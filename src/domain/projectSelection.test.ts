import { describe, it, expect } from 'vitest';
import { groupMoveDelta } from './projectSelection';
import { archivedFlowTasks, flowDefForProject, layoutFromDef, reconcileFlowLayout } from './flow';
import { seedBoard } from '../store/seed';
import { archiveTask } from './archiveOps';

describe('group movement', () => {
  it('uses the same snapped delta for every member and stops at the group boundary', () => {
    const projects = seedBoard().projects;
    expect(groupMoveDelta(projects, 19, 17)).toEqual({ x: 16, y: 16 });
    expect(groupMoveDelta(projects, -99999, -99999)).toEqual({ x: -96, y: -104 });
  });
  it('does not move an empty selection', () => expect(groupMoveDelta([], 90, 80)).toEqual({x:0,y:0}));
});

describe('archived flow history', () => {
  it('includes an archived subtree without modifying current tasks and deduplicates restored tasks', () => {
    const source = seedBoard().projects[0];
    const root = source.tasks.find(t => t.parentId === null && source.tasks.some(c => c.parentId === t.id))!;
    const result = archiveTask(source, root.id)!;
    const history = archivedFlowTasks(result.project, [result.item]);
    expect(history.map(t => t.id)).toContain(root.id);
    expect(history.length).toBeGreaterThan(1);
    const layout = reconcileFlowLayout(layoutFromDef(flowDefForProject(source)), result.project.tasks, history);
    expect(layout.nodes.filter(n => n.archived).length).toBe(history.length);
    expect(result.project.tasks.some(t => t.id === root.id)).toBe(false);
    expect(archivedFlowTasks(source, [result.item])).toHaveLength(0);
    expect(archivedFlowTasks({...source,id:'other'}, [result.item])).toHaveLength(0);
  });
});
