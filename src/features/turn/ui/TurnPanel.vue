<script setup lang="ts">
import { CornerDownLeft, CornerDownRight, GitBranch, TriangleAlert } from 'lucide-vue-next';
import type { Preview, TurnSide } from '../../../shared/types';
import { intervalText, planLabel } from '../lib/planner';

defineProps<{ preview: Preview | null; allowedSide: TurnSide; selectedPlan: number }>();
const emit = defineEmits<{ side: [side: TurnSide]; pick: [index: number] }>();

const sides: Array<{ id: TurnSide; label: string }> = [
  { id: 'auto', label: '不限侧' },
  { id: 'left', label: '只许左转' },
  { id: 'right', label: '只许右转' },
];
</script>

<template>
  <section class="console-section turn-panel" aria-label="转胯绕角">
    <div class="section-heading"><h2><GitBranch :size="16" /> 转胯绕角</h2></div>
    <div class="side-row" role="group" aria-label="允许转向的一侧">
      <button v-for="item in sides" :key="item.id" class="side-button"
        :class="{ selected: allowedSide === item.id }" :aria-pressed="allowedSide === item.id"
        @click="emit('side', item.id)">
        <CornerDownLeft v-if="item.id === 'left'" :size="14" />
        <CornerDownRight v-else-if="item.id === 'right'" :size="14" />
        {{ item.label }}
      </button>
    </div>

    <div v-if="preview" class="plan-list">
      <button v-for="(plan, index) in preview.candidates" :key="plan.kind + plan.side + index"
        class="plan-card" :class="{ selected: selectedPlan === index, dim: !plan.withinBudget || !plan.feasible }"
        :aria-pressed="selectedPlan === index" @click="emit('pick', index)">
        <div class="plan-head">
          <b>{{ planLabel(plan) }}</b>
          <span v-if="!plan.feasible" class="plan-tag bad">隔断</span>
          <span v-else-if="!plan.withinBudget" class="plan-tag warn">超预算</span>
          <span v-else class="plan-tag ok">可执行</span>
        </div>
        <div class="plan-metrics">
          <span>最大余量 <b>{{ plan.peakMargin }}</b></span>
          <span>最差余量 <b>{{ plan.worstMargin }}</b></span>
          <span>耗力 <b>−{{ plan.cost }}</b></span>
          <span>姿态路径 <b>{{ plan.distance }}</b></span>
        </div>
        <div v-if="plan.blocked.length" class="plan-blocked">
          <TriangleAlert :size="13" />
          <span v-for="(interval, blockIndex) in plan.blocked" :key="blockIndex">
            阻断区间 {{ intervalText(interval) }}<template v-if="interval.beamId"> · 梁 {{ interval.beamId }}</template>
          </span>
        </div>
      </button>
      <p v-if="!preview.candidates.some(plan => plan.feasible && plan.withinBudget)" class="turn-hint">
        两端姿势合法但中间被凸梁与固定脚点隔断，可切换转向侧或改选岩点。
      </p>
    </div>
    <p v-else class="turn-hint">选择肢体与岩点后，这里对比直走与转胯方案。</p>
  </section>
</template>
