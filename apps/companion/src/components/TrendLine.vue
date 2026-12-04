<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    points: { value: number; good?: boolean; label?: string }[];
    height?: number;
    min?: number;
    max?: number;
    color?: string;
  }>(),
  { height: 90, color: 'var(--gold)' },
);

const width = 600;
const pad = 8;

const bounds = computed(() => {
  const values = props.points.map((p) => p.value);
  const lo = props.min ?? Math.min(...values);
  const hi = props.max ?? Math.max(...values);
  return { lo, hi: hi === lo ? lo + 1 : hi };
});

const coords = computed(() =>
  props.points.map((p, i) => {
    const x = props.points.length === 1 ? width / 2 : pad + (i / (props.points.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (p.value - bounds.value.lo) / (bounds.value.hi - bounds.value.lo)) * (props.height - pad * 2);
    return { x, y, ...p };
  }),
);

const line = computed(() => coords.value.map((c, i) => `${i ? 'L' : 'M'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' '));
const area = computed(() => {
  if (!coords.value.length) return '';
  const first = coords.value[0];
  const last = coords.value[coords.value.length - 1];
  return `${line.value} L${last.x.toFixed(1)},${props.height} L${first.x.toFixed(1)},${props.height} Z`;
});
const gradientId = `trend-${Math.random().toString(36).slice(2)}`;
</script>

<template>
  <svg v-if="points.length" class="trend" :viewBox="`0 0 ${width} ${height}`" preserveAspectRatio="none" :style="{ height: `${height}px` }">
    <defs>
      <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" :stop-color="color" stop-opacity="0.35" />
        <stop offset="100%" :stop-color="color" stop-opacity="0" />
      </linearGradient>
    </defs>
    <path :d="area" :fill="`url(#${gradientId})`" />
    <path :d="line" fill="none" :stroke="color" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
    <circle
      v-for="(c, i) in coords"
      :key="i"
      :cx="c.x"
      :cy="c.y"
      r="4"
      vector-effect="non-scaling-stroke"
      :fill="c.good === undefined ? color : c.good ? 'var(--win)' : 'var(--loss)'"
    >
      <title>{{ c.label ?? c.value }}</title>
    </circle>
  </svg>
</template>

<style scoped>
.trend {
  width: 100%;
  display: block;
  overflow: visible;
}
</style>
