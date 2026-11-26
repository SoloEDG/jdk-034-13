import { ref } from 'vue';
import type { TurnSide } from '../../../shared/types';

/** 玩家限制允许转向的一侧：auto 不限制，left / right 只看对应侧的转胯解 */
export function useTurn() {
  const allowedSide = ref<TurnSide>('auto');
  const selectedPlan = ref(0);
  function reset() {
    allowedSide.value = 'auto';
    selectedPlan.value = 0;
  }
  return { allowedSide, selectedPlan, reset };
}
