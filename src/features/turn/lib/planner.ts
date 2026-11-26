import { distance, polylineLength } from '../../../shared/geometry';
import type {
  Beam, BlockedInterval, Contacts, Failure, Limb, PathFailure, Plan, PlanKind, Route, TurnSide,
} from '../../../shared/types';
import { holdAt } from '../../wall/lib/holds';
import { isHand } from '../../limbs/lib/reach';
import { moveCost } from '../../stamina/lib/cost';
import { directHip, movingLimbEnd, reachLength, turnHip, turnYaw } from './kinematics';
import { buildPath, frameBalance, SAMPLES, type BuiltFrame } from './path';

const TURN_SURCHARGE = 3;

type Side = Exclude<TurnSide, 'auto'>;

/** 将逐帧碰撞聚合成连续阻断区间（按帧号） */
function blockedIntervals(samples: BuiltFrame[]): BlockedInterval[] {
  const intervals: BlockedInterval[] = [];
  let start: number | null = null;
  let beamId: string | undefined;
  samples.forEach((item, index) => {
    if (item.collision) {
      if (start === null) {
        start = index;
        beamId = item.collision.beamId;
      }
    } else if (start !== null) {
      intervals.push({ from: start, to: index - 1, beamId });
      start = null;
      beamId = undefined;
    }
  });
  if (start !== null) intervals.push({ from: start, to: samples.length - 1, beamId });
  return intervals;
}

function firstPathFailure(samples: BuiltFrame[]): PathFailure | null {
  for (let i = 0; i < samples.length; i += 1) {
    const item = samples[i];
    if (item.collision?.beamId) {
      return { kind: 'collision', segment: i, frame: item.frame, beamId: item.collision.beamId };
    }
    if (item.collision?.fixedLimb) {
      return { kind: 'collision', segment: i, frame: item.frame };
    }
    if (i > 0 && i < samples.length - 1 && item.frame.margin < 0) {
      return { kind: 'balance', segment: i, frame: item.frame };
    }
  }
  return null;
}

export interface PlanRequest {
  kind: PlanKind;
  side: Side;
  beam?: Beam;
}

/** 构造单个连续方案并完成整段姿态检查 */
export function buildPlan(
  route: Route,
  contacts: Contacts,
  next: Contacts,
  moveLimb: Limb,
  target: string,
  energy: number,
  request: PlanRequest,
): Plan {
  const direct = request.kind === 'direct';
  const hipAt = (t: number) => direct
    ? directHip(route, contacts, next, t)
    : turnHip(route, contacts, next, request.beam as Beam, request.side, t);
  const yawAt = (t: number) => turnYaw(request.side, t, direct);
  const endAt = (t: number) => movingLimbEnd(route, contacts, moveLimb, target, t);

  const samples = buildPath(route, contacts, next, moveLimb, hipAt, yawAt, endAt);
  const frames = samples.map(item => item.frame);
  const blocked = blockedIntervals(samples);
  const firstFailure = firstPathFailure(samples);

  const { support, landing } = frameBalance(route, contacts, moveLimb, next);
  const targetHold = holdAt(route, target);
  const reach = reachLength(route, targetHold, moveLimb, energy);
  // 可达性沿用原有身体原点模型，只在落点（末帧）判定，与 measureReach 保持一致
  const hand = isHand(moveLimb);
  const originOffset = {
    x: (moveLimb.startsWith('l') ? -1 : 1) * 18,
    y: hand ? -33 : 26,
  };
  const lastFrame = frames[frames.length - 1];
  const overReach = distance(
    { x: lastFrame.hip.x + originOffset.x, y: lastFrame.hip.y + originOffset.y },
    lastFrame.movingEnd,
  ) > reach;

  const peakMargin = Math.max(...frames.map(frame => frame.margin));
  const worstMargin = Math.min(...frames.map(frame => frame.margin));
  const hipDistance = Math.round(polylineLength(frames.map(frame => frame.hip)));
  const travel = Math.round(polylineLength(frames.map(frame => frame.movingEnd)));
  const baseCost = moveCost(travel, targetHold.kind, route.tilt, support.margin);
  const cost = baseCost + (direct ? 0 : TURN_SURCHARGE);

  const endpointIllegal = support.margin < 0 || landing.margin < 0;
  const feasible = !overReach && !endpointIllegal && firstFailure === null;
  const withinBudget = energy >= cost;

  let failure: Failure | null = null;
  if (overReach) failure = 'reach';
  else if (endpointIllegal) failure = 'support';
  else if (firstFailure) failure = firstFailure.kind;
  else if (!withinBudget) failure = 'energy';

  return {
    kind: request.kind,
    side: request.side,
    feasible,
    withinBudget,
    frames,
    cost,
    distance: hipDistance,
    travel,
    reach,
    support,
    landing,
    peakMargin,
    worstMargin,
    blocked,
    firstFailure,
    failure,
  };
}

/** 候选方案排序：可行优先，再比最大支撑余量（高者优），再比耗力，最后比路径长度 */
export function rankPlans(plans: Plan[]): Plan[] {
  return [...plans].sort((a, b) => {
    if (a.feasible !== b.feasible) return a.feasible ? -1 : 1;
    if (a.peakMargin !== b.peakMargin) return b.peakMargin - a.peakMargin;
    if (a.cost !== b.cost) return a.cost - b.cost;
    return a.distance - b.distance;
  });
}

/**
 * 生成肢体 + 岩点组合下的全部候选：直走始终给出；每条凸梁给出左右两个转胯解，
 * 再按玩家允许的转向侧过滤。预算内候选全部保留，不只返回最短 / 最省力的一条。
 */
export function candidatePlans(
  route: Route,
  contacts: Contacts,
  next: Contacts,
  moveLimb: Limb,
  target: string,
  energy: number,
  allowedSide: TurnSide,
): Plan[] {
  const direct = buildPlan(route, contacts, next, moveLimb, target, energy, { kind: 'direct', side: moveLimb.startsWith('l') ? 'left' : 'right' });
  const plans: Plan[] = [direct];
  for (const beam of route.beams) {
    for (const side of ['left', 'right'] as Side[]) {
      if (allowedSide !== 'auto' && allowedSide !== side) continue;
      plans.push(buildPlan(route, contacts, next, moveLimb, target, energy, { kind: 'turn', side, beam }));
    }
  }
  return rankPlans(plans);
}

export function planLabel(plan: Plan) {
  return plan.kind === 'direct' ? '直走贴梁' : `转胯绕角 · ${plan.side === 'left' ? '向左' : '向右'}`;
}

/** 帧号转百分比区间描述，供 UI 标注阻断段 */
export function intervalText(interval: BlockedInterval) {
  const pct = (index: number) => Math.round((index / SAMPLES) * 100);
  return `${pct(interval.from)}%–${pct(interval.to)}% 行程`;
}
