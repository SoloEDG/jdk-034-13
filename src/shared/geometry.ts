import type { Beam, Point } from './types';

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function centroid(points: Point[]): Point {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  };
}

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** 二次贝塞尔曲线，用于转胯时髋部绕过凸梁的弧线 */
export function quadratic(a: Point, control: Point, b: Point, t: number): Point {
  const k = 1 - t;
  return {
    x: k * k * a.x + 2 * k * t * control.x + t * t * b.x,
    y: k * k * a.y + 2 * k * t * control.y + t * t * b.y,
  };
}

export function polylineLength(points: Point[]) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += distance(points[i - 1], points[i]);
  return total;
}

function cross(origin: Point, a: Point, b: Point) {
  return (a.x - origin.x) * (b.y - origin.y) - (a.y - origin.y) * (b.x - origin.x);
}

/** 点是否落在凸多边形内（含边界） */
export function pointInPolygon(point: Point, polygon: Point[]) {
  let sign = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const value = cross(a, b, point);
    if (value === 0) continue;
    const current = value > 0 ? 1 : -1;
    if (sign === 0) sign = current;
    else if (sign !== current) return false;
  }
  return true;
}

function onSegment(point: Point, a: Point, b: Point) {
  return Math.abs(cross(a, b, point)) < 1e-9
    && Math.min(a.x, b.x) - 1e-9 <= point.x && point.x <= Math.max(a.x, b.x) + 1e-9
    && Math.min(a.y, b.y) - 1e-9 <= point.y && point.y <= Math.max(a.y, b.y) + 1e-9;
}

/** 两线段是否相交（含端点相接） */
export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point) {
  const abcd = cross(a, b, c) * cross(a, b, d);
  const cdab = cross(c, d, a) * cross(c, d, b);
  if (abcd === 0 && cdab === 0) {
    return onSegment(a, c, d) || onSegment(b, c, d) || onSegment(c, a, b) || onSegment(d, a, b);
  }
  return abcd <= 0 && cdab <= 0;
}

/** 线段是否与凸多边形相交：端点在内或穿过任一边 */
export function segmentHitsPolygon(a: Point, b: Point, polygon: Point[]) {
  if (pointInPolygon(a, polygon) || pointInPolygon(b, polygon)) return true;
  for (let i = 0; i < polygon.length; i += 1) {
    const c = polygon[i];
    const d = polygon[(i + 1) % polygon.length];
    if (segmentsIntersect(a, b, c, d)) return true;
  }
  return false;
}

/** 凸梁的包围四边形（沿 tip 方向取 thickness 半厚） */
export function beamPolygon(beam: Beam): Point[] {
  const length = Math.hypot(beam.tip.x, beam.tip.y) || 1;
  const nx = -beam.tip.y / length;
  const ny = beam.tip.x / length;
  const end: Point = { x: beam.x + beam.tip.x, y: beam.y + beam.tip.y };
  const offset = (point: Point, sign: number): Point => ({
    x: point.x + nx * beam.thickness * sign,
    y: point.y + ny * beam.thickness * sign,
  });
  return [offset(beam, 1), offset(end, 1), offset(end, -1), offset(beam, -1)];
}

/** 线段是否撞上凸梁 */
export function segmentHitsBeam(a: Point, b: Point, beam: Beam) {
  return segmentHitsPolygon(a, b, beamPolygon(beam));
}

/** 点到线段的最短距离，用于判定肢体是否被固定脚点隔断 */
export function pointToSegment(point: Point, a: Point, b: Point) {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lengthSquared = vx * vx + vy * vy;
  if (lengthSquared === 0) return distance(point, a);
  const t = clamp(((point.x - a.x) * vx + (point.y - a.y) * vy) / lengthSquared, 0, 1);
  return distance(point, { x: a.x + vx * t, y: a.y + vy * t });
}
