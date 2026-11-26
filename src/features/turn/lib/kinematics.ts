import { clamp, lerp } from '../../../shared/geometry';
import type { Beam, Contacts, Hold, Limb, Point, Route } from '../../../shared/types';
import { grip, holdAt } from '../../wall/lib/holds';
import { body } from '../../limbs/lib/support';
import { isHand } from '../../limbs/lib/reach';

/** 身体相对髋心的关节偏移（未转向时），键同 Limb */
const jointOffset: Record<Limb, Point> = {
  lh: { x: -14, y: -20 },
  rh: { x: 14, y: -20 },
  lf: { x: -9, y: 20 },
  rf: { x: 9, y: 20 },
};

/** 转向后的关节位置（绕髋心 yaw 角，弧度） */
export function jointAt(hip: Point, limb: Limb, yaw: number): Point {
  const offset = jointOffset[limb];
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return {
    x: hip.x + offset.x * cos - offset.y * sin,
    y: hip.y + offset.x * sin + offset.y * cos,
  };
}

/** 直走方案的髋部：起势与落点身体中心之间线性插值 */
export function directHip(route: Route, contacts: Contacts, next: Contacts, t: number): Point {
  return lerp(body(route, contacts), body(route, next), t);
}

/**
 * 转胯方案的髋部弧线：沿直走走廊行进，同时按 sin 包络把髋部沿梁的法向
 * 推到梁厚度之外，两端外推量归零（起势 / 落点姿势不变），中段充分让开转角。
 * side 为转向侧（left 向左让髋，right 向右让髋）。
 */
export function turnHip(route: Route, contacts: Contacts, next: Contacts, beam: Beam, side: 'left' | 'right', t: number): Point {
  const direct = directHip(route, contacts, next, t);
  const length = Math.hypot(beam.tip.x, beam.tip.y) || 1;
  const nx = -beam.tip.y / length;
  const ny = beam.tip.x / length;
  const sign = side === 'left' ? -1 : 1;
  // 包络在中段峰值，两端为 0，保证起势与落点不被平移、中间从梁外侧绕过
  const envelope = Math.sin(Math.PI * t);
  const clearance = (beam.thickness + 92) * envelope;
  return {
    x: direct.x + nx * clearance * sign,
    y: direct.y + ny * clearance * sign,
  };
}

/** 转向角（弧度）：直走为 0，转胯峰值约 32°，两端回正 */
export function turnYaw(side: 'left' | 'right', t: number, direct: boolean) {
  if (direct) return 0;
  const peak = (32 * Math.PI) / 180;
  return (side === 'left' ? -1 : 1) * peak * Math.sin(Math.PI * t);
}

/** 移动肢末端在第 t 帧的位置：起点岩点到目标岩点线性移动 */
export function movingLimbEnd(route: Route, contacts: Contacts, limb: Limb, target: string, t: number): Point {
  return lerp(holdAt(route, contacts[limb]), holdAt(route, target), t);
}

/** 当前体力下某肢体对某岩点的可触及长度 */
export function reachLength(route: Route, hold: Hold, limb: Limb, energy: number) {
  const hand = isHand(limb);
  const bonus = grip[hold.kind].reach;
  return Math.round((hand ? 169 : 130) + bonus - route.tilt * .45 - clamp(28 - energy, 0, 28) * .45);
}
