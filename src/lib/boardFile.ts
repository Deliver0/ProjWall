// 「保存备份」的唯一入口：工具栏按钮和 Ctrl+S 都走这里。
// 分开成独立模块是为了让键盘快捷键和按钮共享同一套提示文案和失败处理。
import { currentSnapshot, useBoard } from '../store/useBoardStore';
import { saveTextToFile, type SaveResult } from './saveFile';

export async function saveNow(opts: { asNew?: boolean } = {}): Promise<SaveResult> {
  // 任务文字和备注都是「失焦才写库」的。不先 blur，用户刚敲的内容会漏在文件外，
  // 保存出来的还是上一次的状态。
  const el = document.activeElement as HTMLElement | null;
  if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) el.blur();

  const text = JSON.stringify(currentSnapshot(), null, 2);
  const res = await saveTextToFile(text, opts);
  const toast = useBoard.getState().showToast;

  switch (res.status) {
    case 'saved':
      toast(`已保存到「${res.fileName}」`);
      break;
    case 'unsupported':
      toast('浏览器不支持直接写文件，已改为下载');
      break;
    case 'error':
      toast(`保存失败：${res.error ?? '未知错误'}`);
      break;
    case 'cancelled':
    default:
      break; // 用户主动取消，不用提示
  }
  return res;
}
