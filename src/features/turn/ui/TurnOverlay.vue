<script setup lang="ts">
import { computed } from 'vue';
import { beamPolygon } from '../../../shared/geometry';
import type { MoveRecord, Preview, Route } from '../../../shared/types';
import { SAMPLES } from '../lib/path';

const props = defineProps<{ route: Route; preview: Preview | null; frame?: MoveRecord | null }>();

const activePlan = computed(() => props.frame?.plan ?? props.preview?.plan ?? null);
const candidates = computed(() => props.frame?.candidates ?? props.preview?.candidates ?? []);
const firstFailure = computed(() => props.frame?.firstFailure ?? props.preview?.firstFailure ?? null);

function polygonPoints(id: string) {
  const beam = props.route.beams.find(item => item.id === id);
  return beam ? beamPolygon(beam).map(point => `${point.x},${point.y}`).join(' ') : '';
}

const hipPath = computed(() => {
  if (!activePlan.value) return '';
  return activePlan.value.frames.map((frame, index) => `${index === 0 ? 'M' : 'L'}${frame.hip.x} ${frame.hip.y}`).join(' ');
});

const endPath = computed(() => {
  if (!activePlan.value) return '';
  return activePlan.value.frames.map((frame, index) => `${index === 0 ? 'M' : 'L'}${frame.movingEnd.x} ${frame.movingEnd.y}`).join(' ');
});

const blockedMarks = computed(() => {
  const plan = activePlan.value;
  if (!plan) return [];
  return plan.blocked.map(interval => {
    const mid = Math.round((interval.from + interval.to) / 2);
    return { interval, point: plan.frames[Math.min(mid, SAMPLES)].hip };
  });
});
</script>

<template>
  <g class="turn-overlay" aria-hidden="true">
    <g v-for="beam in route.beams" :key="beam.id" class="beam">
      <polygon :points="polygonPoints(beam.id)" class="beam-shape" />
      <line :x1="beam.x" :y1="beam.y" :x2="beam.x + beam.tip.x" :y2="beam.y + beam.tip.y" class="beam-ridge" />
      <text :x="beam.x + beam.tip.x * .5" :y="beam.y + beam.tip.y * .5 - 8" class="beam-label">{{ beam.id }}</text>
    </g>

    <g v-if="activePlan">
      <path :d="hipPath" class="plan-hip" :class="{ blocked: !activePlan.feasible }" />
      <path :d="endPath" class="plan-end" />
      <g v-for="plan in candidates" :key="plan.kind + plan.side + (plan.blocked[0]?.beamId ?? '')">
        <circle v-if="plan.feasible && plan.kind === 'turn'" :cx="plan.frames[Math.round(SAMPLES / 2)].hip.x"
          :cy="plan.frames[Math.round(SAMPLES / 2)].hip.y" r="3.5" class="turn-dot" :class="plan.side" />
      </g>
      <g v-for="(mark, index) in blockedMarks" :key="index">
        <circle :cx="mark.point.x" :cy="mark.point.y" r="7" class="block-dot" />
      </g>
      <g v-if="firstFailure">
        <circle :cx="firstFailure.frame.hip.x" :cy="firstFailure.frame.hip.y" r="10" class="failure-dot" />
        <text :x="firstFailure.frame.hip.x + 13" :y="firstFailure.frame.hip.y + 4" class="failure-label">
          第 {{ firstFailure.segment }}/{{ SAMPLES }} 段
        </text>
      </g>
    </g>
  </g>
</template>
