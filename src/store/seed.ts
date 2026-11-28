import type { BoardSnapshot, Project, Task } from '../domain/types';
import { SCHEMA_VERSION } from '../domain/constants';

const now = Date.now();

function task(projectId: string, text: string, parentId: string | null, order: number, extra: Partial<Task> = {}): Task {
  return {
    id: `tsk_${Math.random().toString(36).slice(2, 12)}`,
    projectId,
    parentId,
    order,
    text,
    done: false,
    doneAt: null,
    active: false,
    activeAt: null,
    createdAt: now,
    ...extra,
  };
}

function buildProject(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  z: number,
  color: string,
  tasks: Task[]
): Project {
  return { id, title, note: '', x, y, w, h, z, color, collapsed: false, createdAt: now, updatedAt: now, tasks };
}

export function seedBoard(): BoardSnapshot {
  const p1 = 'prj_demo1';
  const p2 = 'prj_demo2';
  const p3 = 'prj_demo3';

  const devId = 'tsk_dev';
  const t1 = [
    task(p1, '需求梳理', null, 1, { done: true, doneAt: now }),
    task(p1, '视觉稿定稿', null, 2, { done: true, doneAt: now }),
    task(p1, '前端开发', null, 3, { active: true, activeAt: now }),
    task(p1, '首页组件', devId, 1),
    task(p1, '交互联调', devId, 2, { active: true, activeAt: now }),
    task(p1, '上线验收', null, 4),
  ];
  t1[2] = { ...t1[2], id: devId };

  const t2 = [
    task(p2, '合同签署', null, 1, { done: true, doneAt: now }),
    task(p2, '接口对接', null, 2),
    task(p2, '验收演示', null, 3),
  ];

  const t3 = [
    task(p3, '拉取全年数据', null, 1),
    task(p3, '关键指标对比', null, 2),
    task(p3, '写成复盘文档', null, 3),
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    projects: [
      buildProject(p1, '官网改版', 96, 104, 344, 296, 1, '#378ADD', t1),
      buildProject(p2, '客户 A 交付', 480, 104, 344, 240, 2, '#1D9E75', t2),
      buildProject(p3, '年度复盘', 96, 440, 344, 264, 3, '#EF9F27', t3),
    ],
    archives: [],
    viewport: { x: 40, y: 20, zoom: 1 },
    settings: { gridSnap: true, focusMode: false, theme: 'ink' },
    zOrder: { [p1]: 1, [p2]: 2, [p3]: 3 },
    calendar: {},
  };
}
