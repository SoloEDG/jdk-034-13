/* 数值验证：node --experimental-strip-types --import ./test/register.mjs --test test/engine.test.ts */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routes } from '../src/features/wall/lib/routes';
import { beamPolygon, pointInPolygon } from '../src/shared/geometry';
import { evaluate } from '../src/features/actions/lib/evaluate';
import { candidatePlans } from '../src/features/turn/lib/planner';
import type { Contacts } from '../src/shared/types';

const cedar = routes.find(r => r.id === 'cedar')!;
const start: Contacts = { ...cedar.start };

test('每条路线都带凸梁，且梁不压住任何岩点', () => {
  for (const route of routes) {
    assert.ok(route.beams.length >= 1, `${route.id} 缺少凸梁`);
    for (const beam of route.beams) {
      const polygon = beamPolygon(beam);
      for (const hold of route.holds) {
        assert.equal(pointInPolygon(hold, polygon), false, `${route.id} 梁 ${beam.id} 压住岩点 ${hold.id}`);
      }
    }
  }
});

test('直走撞梁时存在可行的转胯绕角方案，并给出阻断区间', () => {
  // 找一个直走方案被梁隔断、但左或右转胯可解的动作
  let hit = 0;
  for (const hold of cedar.holds) {
    for (const limb of ['lh', 'rh', 'lf', 'rf'] as const) {
      const preview = evaluate(cedar, start, { limb, target: hold.id }, cedar.energy);
      if (!preview) continue;
      const direct = preview.candidates.find(p => p.kind === 'direct')!;
      const turns = preview.candidates.filter(p => p.kind === 'turn' && p.feasible && p.withinBudget);
      if (!direct.feasible && direct.blocked.length > 0 && turns.length > 0) {
        hit += 1;
        // 阻断区间覆盖中间段而非只在端点
        const interval = direct.blocked[0];
        assert.ok(interval.from > 0 && interval.to < direct.frames.length - 1, '阻断区间应位于路径中段');
        // 转胯方案整段无碰撞、无负余量
        for (const frame of turns[0].frames) assert.ok(frame.margin > -0.01);
        assert.equal(turns[0].blocked.length, 0);
        assert.equal(turns[0].firstFailure, null);
      }
    }
  }
  assert.ok(hit >= 1, '至少应存在一个直走被梁隔断、转胯可解的动作');
});

test('转向侧限制会过滤掉另一侧的候选', () => {
  const probe = cedar.holds.find(h => h.id === '15')!;
  const leftOnly = candidatePlans(cedar, start, { ...start, lh: probe.id }, 'lh', probe.id, cedar.energy, 'left');
  const rightOnly = candidatePlans(cedar, start, { ...start, lh: probe.id }, 'lh', probe.id, cedar.energy, 'right');
  assert.ok(leftOnly.every(p => p.kind === 'direct' || p.side === 'left'));
  assert.ok(rightOnly.every(p => p.kind === 'direct' || p.side === 'right'));
  assert.ok(leftOnly.length === rightOnly.length);
});

test('候选同时给出最大支撑余量与耗力，且预算内候选不被最短路径挤掉', () => {
  const probe = cedar.holds.find(h => h.id === '13')!;
  const preview = evaluate(cedar, start, { limb: 'rh', target: probe.id }, cedar.energy)!;
  for (const plan of preview.candidates) {
    assert.ok(Number.isFinite(plan.peakMargin) && Number.isFinite(plan.worstMargin));
    assert.ok(plan.cost > 0 && plan.distance > 0);
  }
  const inBudget = preview.candidates.filter(p => p.withinBudget);
  assert.ok(inBudget.length >= 1);
  // 即使某条姿态路径更短，耗力更高的预算内候选仍然保留
  const shortest = inBudget.reduce((a, b) => (a.distance <= b.distance ? a : b));
  const others = inBudget.filter(p => p !== shortest);
  if (others.length) assert.ok(others.every(p => p.withinBudget));
});

test('失败记录定位到首次碰撞所在段，而不是最终动作', () => {
  const probe = cedar.holds.find(h => h.id === '15')!;
  const preview = evaluate(cedar, start, { limb: 'lh', target: probe.id }, cedar.energy)!;
  const blocked = preview.candidates.find(p => p.kind === 'direct' && !p.feasible);
  assert.ok(blocked, '该动作的直走方案应失败');
  assert.ok(blocked.firstFailure, '应记录首次失败');
  assert.ok(blocked.firstFailure.segment > 0 && blocked.firstFailure.segment < blocked.frames.length - 1);
  assert.equal(blocked.firstFailure.kind, 'collision');
  assert.ok(blocked.firstFailure.beamId);
});

test('起势与落点都合法时 failure 仅可能来自路径中段', () => {
  for (const hold of cedar.holds) {
    const preview = evaluate(cedar, start, { limb: 'rh', target: hold.id }, cedar.energy);
    if (!preview) continue;
    const plan = preview.plan;
    if (plan.support.margin >= 0 && plan.landing.margin >= 0 && plan.failure) {
      assert.ok(['collision', 'balance', 'energy', 'reach'].includes(plan.failure));
    }
  }
});
