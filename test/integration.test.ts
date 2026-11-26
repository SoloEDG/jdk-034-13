import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routes } from '../src/features/wall/lib/routes';
import { evaluate } from '../src/features/actions/lib/evaluate';
import { settle } from '../src/features/actions/lib/settle';
import { readAttempts, saveAttempts } from '../src/features/records/lib/storage';
import type { MoveRecord } from '../src/shared/types';

const cedar = routes.find(r => r.id === 'cedar')!;
const start = { ...cedar.start };

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) { return this.map.get(key) ?? null; }
  setItem(key: string, value: string) { this.map.set(key, value); }
  removeItem(key: string) { this.map.delete(key); }
  clear() { this.map.clear(); }
  get length() { return this.map.size; }
  key(index: number) { return [...this.map.keys()][index] ?? null; }
}

test('执行选中的连续方案：成功时扣体力并落点，记录保留整段轨迹', () => {
  // 找一个转胯可解的动作（雪松脊线 lh->11 左转）
  const preview = evaluate(cedar, start, { limb: 'lh', target: '11' }, cedar.energy, 'auto', 0)!;
  const turnIndex = preview.candidates.findIndex(p => p.kind === 'turn' && p.feasible && p.withinBudget);
  assert.ok(turnIndex >= 0);
  const chosen = evaluate(cedar, start, { limb: 'lh', target: '11' }, cedar.energy, 'auto', turnIndex)!;
  assert.equal(chosen.plan.failure, null);
  const { record, result } = settle(cedar, start, cedar.energy, chosen);
  assert.equal(result, null); // 还没到终点
  assert.equal(record.energyAfter, cedar.energy - record.cost);
  assert.deepEqual(record.next, { ...start, lh: '11' });
  assert.ok(record.plan.frames.length > 2);
  assert.equal(record.firstFailure, null);
  assert.equal(record.blocked.length, 0);
});

test('失败动作记录首次碰撞发生的段，而非只停在最终动作', () => {
  const preview = evaluate(cedar, start, { limb: 'lh', target: '11' }, cedar.energy)!;
  const blocked = preview.candidates.find(p => p.kind === 'direct' && !p.feasible)!;
  const index = preview.candidates.indexOf(blocked);
  const chosen = evaluate(cedar, start, { limb: 'lh', target: '11' }, cedar.energy, 'auto', index)!;
  const { record, result } = settle(cedar, start, cedar.energy, chosen);
  assert.equal(result, 'fall');
  assert.ok(record.failure === 'collision' || record.failure === 'balance');
  assert.ok(record.firstFailure);
  assert.ok(record.firstFailure.segment > 0 && record.firstFailure.segment < record.plan.frames.length - 1);
  assert.ok(record.blocked.length >= 1);
  // 失败时体力仍按方案扣除（记录 energyAfter），但 contacts 不变由上层 land 控制
  assert.equal(record.energyAfter, Math.max(0, cedar.energy - record.cost));
});

test('尝试记录写入并读回，新字段（plan/firstFailure/blocked）完整保留', () => {
  const storage = new MemoryStorage();
  const preview = evaluate(cedar, start, { limb: 'lh', target: '11' }, cedar.energy)!;
  const { record } = settle(cedar, start, cedar.energy, preview);
  const attempt = { id: 'a1', routeId: cedar.id, result: 'fall' as const, moves: [record as MoveRecord], at: Date.now() };
  assert.equal(saveAttempts(storage as unknown as Storage, [attempt]), true);
  const readBack = readAttempts(storage as unknown as Storage);
  assert.equal(readBack.length, 1);
  const frame = readBack[0].moves[0];
  assert.ok(frame.plan && frame.plan.frames.length > 0);
  assert.ok(Array.isArray(frame.blocked));
  assert.ok(frame.firstFailure === null || typeof frame.firstFailure.segment === 'number');
});

test('预算不足的方案 withinBudget=false 且标记 energy，但仍可在候选中看到', () => {
  const lowEnergy = 2;
  const preview = evaluate(cedar, start, { limb: 'lh', target: '11' }, lowEnergy)!;
  assert.ok(preview.candidates.length >= 2);
  const overBudget = preview.candidates.filter(p => !p.withinBudget);
  assert.ok(overBudget.length >= 1);
  // 更短路径若更耗力，预算内其他候选依旧保留可见
  const inBudget = preview.candidates.filter(p => p.withinBudget);
  assert.ok(inBudget.length >= 1 || preview.candidates.every(p => p.cost > lowEnergy));
});
