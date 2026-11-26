import type { Beam, Hold, HoldKind, Route } from '../../../shared/types';

const layout: Array<[string, number, number, HoldKind, number]> = [
  ['01', 265, 498, 'step', -8], ['02', 390, 494, 'step', 10],
  ['03', 278, 384, 'jug', 18], ['04', 404, 365, 'edge', -15],
  ['05', 178, 351, 'slope', -31], ['06', 342, 424, 'step', 4],
  ['07', 510, 408, 'step', -17], ['08', 337, 295, 'edge', 8],
  ['09', 492, 294, 'jug', -25], ['10', 267, 274, 'jug', 9],
  ['11', 420, 220, 'slope', 31], ['12', 324, 198, 'jug', -12],
  ['13', 540, 225, 'slope', 18], ['14', 455, 132, 'edge', -12],
  ['15', 298, 112, 'slope', -24], ['16', 372, 59, 'jug', 7],
  ['17', 373, 340, 'step', -15], ['18', 463, 349, 'step', 20],
  ['19', 370, 234, 'step', 10], ['20', 473, 195, 'step', 9],
];

const holds: Hold[] = layout.map(([id, x, y, kind, angle]) => ({ id, x, y, kind, angle }));
const start = { lh: '03', rh: '04', lf: '01', rf: '02' };

/**
 * 凸梁（转角棱）。thickness 为半厚；顶点沿 tip 方向延伸。
 * b1 位于髋部上升走廊，直走会撞上、向对应侧转胯可绕过；
 * b2 位于右侧上行通道，制造第二个转角。各路线岩点布局不同，梁按路线单独标定。
 */
const sharedB2: Beam = { id: 'b2', x: 520, y: 150, tip: { x: -10, y: 80 }, thickness: 11 };
const cedarBeams: Beam[] = [
  { id: 'b1', x: 350, y: 298, tip: { x: 6, y: 100 }, thickness: 9 },
  sharedB2,
];
const riftBeams: Beam[] = [
  { id: 'b1', x: 380, y: 380, tip: { x: 60, y: 0 }, thickness: 9 },
  sharedB2,
];
const lunarBeams: Beam[] = [
  { id: 'b1', x: 340, y: 310, tip: { x: 6, y: 112 }, thickness: 10 },
  sharedB2,
];

function riftX(x: number, y: number) {
  return 722 - x + Math.round((500 - y) / 14);
}

function lunarX(x: number, y: number) {
  return x + Math.round((500 - y) / 3.8);
}

export const routes: Route[] = [
  { id: 'cedar', name: '雪松脊线', grade: 'V2', color: '#fdd264', tilt: 0, energy: 100, start, finish: '16', holds, beams: cedarBeams },
  {
    id: 'rift', name: '余震裂隙', grade: 'V4', color: '#78dfc6', tilt: 15, energy: 100, start, finish: '16',
    holds: holds.map(hold => ({ ...hold, x: riftX(hold.x, hold.y), angle: -hold.angle })),
    beams: riftBeams,
  },
  {
    id: 'lunar', name: '月面斜板', grade: 'V5', color: '#ff9f89', tilt: 24, energy: 100, start, finish: '16',
    holds: holds.map(hold => ({ ...hold, x: lunarX(hold.x, hold.y), kind: hold.id === '08' ? 'slope' : hold.kind })),
    beams: lunarBeams,
  },
];
