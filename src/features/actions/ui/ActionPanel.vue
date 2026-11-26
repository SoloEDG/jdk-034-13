<script setup lang="ts">
import { ArrowUpRight, MoveUpRight, TriangleAlert } from 'lucide-vue-next';
import type { Preview } from '../../../shared/types';
import { limbNames } from '../../limbs';
import { failures } from '../lib/evaluate';
import { planLabel } from '../../turn';
import { SAMPLES } from '../../turn';

defineProps<{ preview: Preview | null; invalidTarget: boolean; locked: boolean }>();
defineEmits<{ execute: [] }>();
</script>

<template>
  <section class="console-section action-panel" aria-label="动作执行">
    <h2>动作预览</h2>
    <dl v-if="preview" class="action-data">
      <div><dt>{{ limbNames[preview.move.limb] }} → {{ preview.move.target }} · {{ planLabel(preview.plan) }}</dt><dd>−{{ preview.cost }} 体力</dd></div>
      <div><dt>姿态路径 / 移动行程</dt><dd>{{ preview.distance }} / {{ preview.plan.travel }}</dd></div>
      <div><dt>最大 / 最差支撑余量</dt><dd>{{ preview.plan.peakMargin }} / {{ preview.plan.worstMargin }}</dd></div>
      <div><dt>离点 / 落点支撑余量</dt><dd>{{ preview.support.margin }} / {{ preview.landing.margin }}</dd></div>
    </dl>
    <div v-else class="no-action"><MoveUpRight :size="18" />{{ invalidTarget ? '岩点已占用或与肢体不匹配' : '尚未选择岩点' }}</div>
    <p v-if="preview?.firstFailure" class="action-warning" role="status">
      <TriangleAlert :size="15" />
      {{ failures[preview.firstFailure.kind] }}：首次发生在第 {{ preview.firstFailure.segment }} / {{ SAMPLES }} 段
      <template v-if="preview.firstFailure.beamId">（梁 {{ preview.firstFailure.beamId }}）</template>
    </p>
    <p v-else-if="preview?.failure" class="action-warning" role="status"><TriangleAlert :size="15" /> {{ failures[preview.failure] }}</p>
    <button class="execute" :disabled="!preview || locked" @click="$emit('execute')">执行动作 <ArrowUpRight :size="17" /></button>
  </section>
</template>
