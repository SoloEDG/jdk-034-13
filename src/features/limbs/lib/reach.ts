import type { Limb } from '../../../shared/types';

export function isHand(limb: Limb) {
  return limb === 'lh' || limb === 'rh';
}
