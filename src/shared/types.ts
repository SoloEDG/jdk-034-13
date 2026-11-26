export type Limb = 'lh' | 'rh' | 'lf' | 'rf';
export type Contacts = Record<Limb, string>;
export type HoldKind = 'jug' | 'edge' | 'slope' | 'step';

export interface Point {
  x: number;
  y: number;
}

export interface Hold extends Point {
  id: string;
  kind: HoldKind;
  angle: number;
}

/**
 * 凸梁 / 转角棱：沿 tip 方向的厚梁段，thickness 为半厚，
 * polygon 为包围该梁的凸四边形，身体与固定肢体穿过即视为碰撞。
 */
export interface Beam extends Point {
  id: string;
  tip: Point;
  thickness: number;
}

export interface Route {
  id: string;
  name: string;
  grade: string;
  color: string;
  tilt: number;
  energy: number;
  start: Contacts;
  finish: string;
  holds: Hold[];
  beams: Beam[];
}

export interface Move {
  limb: Limb;
  target: string;
}

export interface Balance {
  margin: number;
  span: number;
}

/** 转向侧限制：auto 不限制，left/right 只允许对应一侧的转胯 */
export type TurnSide = 'auto' | 'left' | 'right';
export type PlanKind = 'direct' | 'turn';

/** 连续姿态路径上的一帧采样 */
export interface PoseFrame {
  t: number;
  hip: Point;
  yaw: number;
  movingEnd: Point;
  margin: number;
  span: number;
}

export type FailureKind = 'reach' | 'support' | 'energy' | 'collision' | 'balance';
export type Failure = FailureKind;

/** 首次碰撞 / 失衡发生在哪一段（帧区间），而非只记录最终动作 */
export interface PathFailure {
  kind: Exclude<FailureKind, 'reach' | 'support' | 'energy'>;
  segment: number;
  frame: PoseFrame;
  beamId?: string;
  blocked?: BlockedInterval;
}

/** 两端合法但中间被梁 / 固定脚点隔断时的阻断区间 */
export interface BlockedInterval {
  from: number;
  to: number;
  beamId?: string;
}

export interface Plan {
  kind: PlanKind;
  side: Exclude<TurnSide, 'auto'>;
  feasible: boolean;
  withinBudget: boolean;
  /** 整段姿态路径的帧采样（含起势与落点） */
  frames: PoseFrame[];
  cost: number;
  distance: number;
  travel: number;
  reach: number;
  /** 离点（起势释放移动肢时）与落点支撑 */
  support: Balance;
  landing: Balance;
  /** 整段路径上出现过的最大支撑余量与最差支撑余量 */
  peakMargin: number;
  worstMargin: number;
  blocked: BlockedInterval[];
  firstFailure: PathFailure | null;
  failure: Failure | null;
}

export interface Preview {
  move: Move;
  next: Contacts;
  cost: number;
  distance: number;
  reach: number;
  support: Balance;
  landing: Balance;
  failure: Failure | null;
  /** 选中的连续方案（直走或转胯绕角） */
  plan: Plan;
  /** 该肢体 + 岩点组合下的全部候选方案，含预算内其他解 */
  candidates: Plan[];
  /** 首次碰撞 / 失衡定位；reach / energy 类失败保持为空 */
  firstFailure: PathFailure | null;
  blocked: BlockedInterval[];
}

export interface MoveRecord extends Preview {
  before: Contacts;
  energyBefore: number;
  energyAfter: number;
}

export interface Attempt {
  id: string;
  routeId: string;
  result: 'success' | 'fall';
  moves: MoveRecord[];
  at: number;
}
