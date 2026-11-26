import type { Contacts, Move, Plan, Preview, Route, TurnSide } from '../../../shared/types';
import { holdAt } from '../../wall/lib/holds';
import { isHand } from '../../limbs/lib/reach';
import { candidatePlans } from '../../turn/lib/planner';

export function evaluate(
  route: Route,
  contacts: Contacts,
  move: Move,
  energy: number,
  allowedSide: TurnSide = 'auto',
  selectIndex = 0,
): Preview | null {
  const target = holdAt(route, move.target);
  if (Object.values(contacts).includes(target.id) || isHand(move.limb) === (target.kind === 'step')) return null;
  const next = { ...contacts, [move.limb]: target.id };
  const candidates = candidatePlans(route, contacts, next, move.limb, target.id, energy, allowedSide);
  // 已排序：可行且最大支撑余量高、耗力低者在前；越界时回退到首个候选
  const index = Math.min(Math.max(selectIndex, 0), candidates.length - 1);
  const plan: Plan = candidates[index];
  return {
    move,
    next,
    cost: plan.cost,
    distance: plan.distance,
    reach: plan.reach,
    support: plan.support,
    landing: plan.landing,
    failure: plan.failure,
    plan,
    candidates,
    firstFailure: plan.firstFailure,
    blocked: plan.blocked,
  };
}

export const failures: Record<string, string> = {
  reach: '超出可触及范围',
  support: '起势或落点支撑不足，无法成立',
  energy: '剩余体力不足',
  collision: '身体与凸梁碰撞，转角路径被隔断',
  balance: '移动过程中支撑余量转负，发生失衡',
};
