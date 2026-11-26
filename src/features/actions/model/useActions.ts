import { computed, ref, watch, type Ref } from 'vue';
import type { Contacts, Limb, MoveRecord, Route, TurnSide } from '../../../shared/types';
import { evaluate } from '../lib/evaluate';
import { settle } from '../lib/settle';

export function useActions(
  route: Ref<Route>,
  contacts: Ref<Contacts>,
  selected: Ref<Limb>,
  energy: Ref<number>,
  allowedSide: Ref<TurnSide>,
  selectedPlan: Ref<number>,
) {
  const target = ref<string | null>(null);
  const moves = ref<MoveRecord[]>([]);
  const result = ref<'success' | 'fall' | null>(null);

  const preview = computed(() => target.value
    ? evaluate(route.value, contacts.value, { limb: selected.value, target: target.value }, energy.value, allowedSide.value, selectedPlan.value)
    : null);

  // 切换肢体、岩点或转向侧时，候选选择回到排序首位
  watch([selected, target, allowedSide], () => { selectedPlan.value = 0; });

  const states = computed(() => Object.fromEntries(route.value.holds.map(hold => {
    if (hold.id === target.value) return [hold.id, 'target'];
    if (Object.values(contacts.value).includes(hold.id)) return [hold.id, 'occupied'];
    const option = evaluate(route.value, contacts.value, { limb: selected.value, target: hold.id }, energy.value, allowedSide.value);
    // 只要存在预算内的可行连续方案（含转胯绕角）即视为可点
    const viable = option?.candidates.some(plan => plan.feasible && plan.withinBudget) ?? false;
    return [hold.id, viable ? 'available' : 'idle'];
  })));

  function choose(id: string) {
    if (!result.value) target.value = id;
  }
  function execute() {
    if (result.value || !preview.value) return null;
    const change = settle(route.value, contacts.value, energy.value, preview.value);
    moves.value.push(change.record);
    result.value = change.result;
    target.value = null;
    selectedPlan.value = 0;
    return change.record;
  }
  function reset() {
    target.value = null;
    moves.value = [];
    result.value = null;
    selectedPlan.value = 0;
  }

  return { target, moves, result, preview, states, choose, execute, reset };
}
