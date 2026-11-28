// 保存备份文件：第一次让用户选位置，之后静默写回同一个文件。
//
// 为什么不用 <a download>：它每次都会走浏览器的下载流程。用户一旦开了
// 「下载前询问每个文件的保存位置」，每次点保存都会弹系统对话框；
// 而且按日期生成文件名，备份会越积越多，也做不到「写回原文件」。
//
// File System Access API 能拿到可持久化的文件句柄：句柄存进 IndexedDB，
// 第二次起直接 createWritable() 覆盖，不弹任何东西。

const DB_NAME = 'projwall-fs';
const DB_STORE = 'handles';
const HANDLE_KEY = 'board-backup';
/** picker 的 id 固定，浏览器会按它记住上次选的目录和文件名 */
const PICKER_ID = 'projwall-backup';

export type SaveStatus = 'saved' | 'cancelled' | 'unsupported' | 'error';

export interface SaveResult {
  status: SaveStatus;
  fileName?: string;
  error?: string;
}

type PermState = 'granted' | 'denied' | 'prompt';

interface WritableLike {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

interface FileHandleLike {
  readonly name: string;
  queryPermission?(opts: { mode: 'readwrite' }): Promise<PermState>;
  requestPermission?(opts: { mode: 'readwrite' }): Promise<PermState>;
  createWritable(): Promise<WritableLike>;
}

type PickerFn = (opts?: {
  id?: string;
  suggestedName?: string;
  types?: { description?: string; accept: Record<string, string[]> }[];
}) => Promise<FileHandleLike>;

const picker = (): PickerFn | null =>
  typeof (window as any).showSaveFilePicker === 'function'
    ? ((window as any).showSaveFilePicker as PickerFn)
    : null;

export const supported = () => !!picker();

function suggestedName() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `projwall-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

// ---- 句柄持久化 ----

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('indexedDB 打不开'));
  });
}

function idbGet<T>(key: string): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise<T | null>((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = () => resolve((req.result as T) ?? null);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      }),
  );
}

function idbPut(key: string, value: unknown): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(value, key);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      }),
  );
}

// 内存缓存：避免每次保存都先去读一遍 IndexedDB（读库要 await，
// 而 showSaveFilePicker 需要用户手势，中间的 await 越少越稳）
let cache: FileHandleLike | null = null;
let loaded = false;

async function loadHandle(): Promise<FileHandleLike | null> {
  if (loaded) return cache;
  loaded = true;
  try {
    cache = await idbGet<FileHandleLike>(HANDLE_KEY);
  } catch {
    cache = null; // 隐私模式等场景下 IndexedDB 不可用，退化成每次都选
  }
  return cache;
}

async function rememberHandle(h: FileHandleLike) {
  cache = h;
  loaded = true;
  try {
    await idbPut(HANDLE_KEY, h);
  } catch {
    /* 存不下就只在本次会话里记住 */
  }
}

/** 已记住的文件名，用于工具栏提示 */
export async function savedFileName(): Promise<string | null> {
  const h = await loadHandle();
  return h?.name ?? null;
}

// ---- 权限 ----

/**
 * 浏览器重启后，持久化的句柄权限可能回到 'prompt'。
 * 这里先查再申请：已授权就完全静默；需要确认时浏览器弹的是「允许修改文件」的
 * 小授权框，而不是文件选择器 —— 比每次重选位置轻得多。
 */
async function ensureWritable(h: FileHandleLike): Promise<boolean> {
  if (!h.queryPermission) return true;
  try {
    const state = await h.queryPermission({ mode: 'readwrite' });
    if (state === 'granted') return true;
    if (state === 'denied') return false;
    if (h.requestPermission) {
      return (await h.requestPermission({ mode: 'readwrite' })) === 'granted';
    }
    return false;
  } catch {
    return false;
  }
}

async function writeHandle(h: FileHandleLike, text: string) {
  const w = await h.createWritable();
  await w.write(text);
  await w.close();
}

// ---- 兜底：不支持 File System Access API 的浏览器 ----

function downloadFallback(text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName();
  a.click();
  URL.revokeObjectURL(url);
}

// ---- 对外入口 ----

/**
 * 保存。默认写回上次的文件；没有记录、权限被拒、文件被移走时才重新弹选择器。
 * asNew=true 强制重新选位置（另存为）。
 */
export async function saveTextToFile(
  text: string,
  opts: { asNew?: boolean } = {},
): Promise<SaveResult> {
  const pick = picker();
  if (!pick) {
    downloadFallback(text);
    return { status: 'unsupported', fileName: suggestedName() };
  }

  // 1) 有记住的文件 → 直接覆盖，全程无弹窗
  if (!opts.asNew) {
    const h = await loadHandle();
    if (h && (await ensureWritable(h))) {
      try {
        await writeHandle(h, text);
        return { status: 'saved', fileName: h.name };
      } catch {
        // 文件被删/改名/被占用 → 丢掉句柄，走下面的重新选择
        cache = null;
        loaded = false;
      }
    }
  }

  // 2) 选位置。id 固定，浏览器会记住上次的目录
  let h: FileHandleLike;
  try {
    h = await pick({
      id: PICKER_ID,
      suggestedName: suggestedName(),
      types: [{ description: 'ProjWall 备份', accept: { 'application/json': ['.json'] } }],
    });
  } catch (e: any) {
    if (e?.name === 'AbortError') return { status: 'cancelled' };
    return { status: 'error', error: String(e?.message ?? e) };
  }

  try {
    await writeHandle(h, text);
  } catch (e: any) {
    return { status: 'error', error: String(e?.message ?? e) };
  }
  await rememberHandle(h);
  return { status: 'saved', fileName: h.name };
}
