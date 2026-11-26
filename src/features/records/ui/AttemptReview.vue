<script setup lang="ts">
import { ChevronLeft, ChevronRight, X } from 'lucide-vue-next';
import type { Attempt, MoveRecord } from '../../../shared/types';
import { limbNames } from '../../limbs';
import { failures } from '../../actions';
import { intervalText, planLabel, SAMPLES } from '../../turn';

defineProps<{ attempt: Attempt; frame: MoveRecord; step: number }>();
defineEmits<{ jump: [index: number]; close: [] }>();
</script>

<template>
  <section class="console-section replay" aria-label="动作回看">
    <div class="section-heading"><h2>动作回看</h2>
      <button class="icon-button" aria-label="关闭回看" @click="$emit('close')"><X :size="17" /></button>
    </div>
    <div class="review-nav">
      <button class="icon-button" aria-label="上一步" :disabled="step === 0" @click="$emit('jump',step-1)"><ChevronLeft :size="17" /></button>
      <b>第 {{ step + 1 }} / {{ attempt.moves.length }} 步</b>
      <button class="icon-button" aria-label="下一步" :disabled="step === attempt.moves.length - 1" @click="$emit('jump',step+1)"><ChevronRight :size="17" /></button>
    </div>
    <dl class="action-data">
      <div><dt>{{ limbNames[frame.move.limb] }}</dt><dd>{{ frame.before[frame.move.limb] }} → {{ frame.move.target }}</dd></div>
      <div v-if="frame.plan"><dt>连续方案</dt><dd>{{ planLabel(frame.plan) }}</dd></div>
      <div><dt>体力变化</dt><dd>{{ frame.energyBefore }} → {{ frame.energyAfter }}</dd></div>
      <div><dt>离点支撑余量</dt><dd>{{ frame.support.margin }}</dd></div>
      <div><dt>落点支撑余量</dt><dd>{{ frame.landing.margin }}</dd></div>
      <div v-if="frame.plan"><dt>最大 / 最差余量</dt><dd>{{ frame.plan.peakMargin }} / {{ frame.plan.worstMargin }}</dd></div>
    </dl>
    <div v-if="frame.blocked?.length" class="review-blocked">
      <span v-for="(interval, index) in frame.blocked" :key="index">阻断区间 {{ intervalText(interval) }}<template v-if="interval.beamId"> · 梁 {{ interval.beamId }}</template></span>
    </div>
    <p v-if="frame.firstFailure" class="action-warning" role="status">
      {{ failures[frame.firstFailure.kind] }}：首次发生在第 {{ frame.firstFailure.segment }} / {{ SAMPLES }} 段
      <template v-if="frame.firstFailure.beamId">（梁 {{ frame.firstFailure.beamId }}）</template>
    </p>
    <p v-else-if="frame.failure" class="action-warning" role="status">{{ failures[frame.failure] }}</p>
  </section>
</template>
