import { pointToSegment, segmentHitsBeam } from '../../../shared/geometry';
import type { Contacts, Limb, PoseFrame, Route } from '../../../shared/types';
import { holdAt } from '../../wall/lib/holds';
import { balance, limbs } from '../../limbs/lib/support';
import { jointAt } from './kinematics';

const SAMPLES = 24;
/** 固定脚点对其余肢体的隔断半径（身体半径的一部分） */
const FOOT_CLEARANCE = 12;

export interface Collision {
  beamId?: string;
  fixedLimb?: Limb;
}

/**
 * 单帧碰撞：身体（髋部）撞梁，或固定肢体的整段穿过凸梁 / 被其他固定脚点隔断。
 * 端点（t=0 / t=1）是已成立的起势与落点姿势，髋部不再重复判梁碰撞，
 * 只在中间段检查身体能否通过；固定肢体仍全程受梁与固定脚点约束。
 */
export function checkFrame(route: Route, contacts: Contacts, moving: Limb, frame: PoseFrame, endpoint: boolean): Collision | null {
  if (!endpoint) {
    for (const beam of route.beams) {
      if (segmentHitsBeam(frame.hip, frame.hip, beam)) return { beamId: beam.id };
    }
  }
  for (const limb of limbs) {
    if (limb === moving) continue;
    const joint = jointAt(frame.hip, limb, frame.yaw);
    const end = holdAt(route, contacts[limb]);
    for (const beam of route.beams) {
      if (segmentHitsBeam(joint, end, beam)) return { beamId: beam.id };
    }
    // 固定脚点隔断：该固定肢体不能穿过另一只固定脚的落点
    for (const blocker of limbs) {
      if (blocker === limb || blocker === moving || !blocker.endsWith('f')) continue;
      const point = holdAt(route, contacts[blocker]);
      if (pointToSegment(point, joint, end) < FOOT_CLEARANCE) return { fixedLimb: blocker };
    }
  }
  return null;
}

/** 起势释放移动肢时与落点的支撑余量（沿用三点锚定模型） */
export function frameBalance(route: Route, contacts: Contacts, moving: Limb, next: Contacts) {
  return {
    support: balance(route, contacts, moving),
    landing: balance(route, next),
  };
}

export interface BuiltFrame {
  frame: PoseFrame;
  collision: Collision | null;
}

/**
 * 按髋部与偏航函数采样整段姿态，逐帧计算支撑与碰撞。
 * hipAt / yawAt 由直走或转胯方案提供，固定三肢的接触始终不变。
 */
export function buildPath(
  route: Route,
  contacts: Contacts,
  next: Contacts,
  moving: Limb,
  hipAt: (t: number) => PoseFrame['hip'],
  yawAt: (t: number) => number,
  movingEndAt: (t: number) => PoseFrame['movingEnd'],
): BuiltFrame[] {
  const support = balance(route, contacts, moving);
  const result: BuiltFrame[] = [];
  for (let i = 0; i <= SAMPLES; i += 1) {
    const t = i / SAMPLES;
    const hip = hipAt(t);
    const yaw = yawAt(t);
    const movingEnd = movingEndAt(t);
    // 运动过程中移动肢离点，锚定支撑沿 t 从离点余量过渡到落点余量
    const landing = balance(route, next);
    const margin = Math.round((support.margin + (landing.margin - support.margin) * t) * 10) / 10;
    const span = Math.round(support.span + (landing.span - support.span) * t);
    const frame: PoseFrame = { t, hip, yaw, movingEnd, margin, span };
    const endpoint = i === 0 || i === SAMPLES;
    result.push({ frame, collision: checkFrame(route, contacts, moving, frame, endpoint) });
  }
  return result;
}

export { SAMPLES };
