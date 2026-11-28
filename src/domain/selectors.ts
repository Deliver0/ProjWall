import type { Project, Task } from './types';
import { childrenOf, leafStats } from './outlineOps';

export function projectStats(project: Project) {
  return leafStats(project.tasks);
}

export type CheckState = 'none' | 'partial' | 'done';

export function checkState(tasks: Task[], task: Task): CheckState {
  const kids = childrenOf(tasks, task.id);
  if (kids.length === 0) return task.done ? 'done' : 'none';
  const doneCount = kids.filter((k) => k.done).length;
  if (doneCount === 0) return 'none';
  if (doneCount === kids.length) return 'done';
  return 'partial';
}

export function activeCount(project: Project): number {
  return project.tasks.filter((t) => t.active).length;
}
