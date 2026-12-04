<script setup lang="ts">
import { computed } from 'vue';

export interface Series {
  id: string;
  label: string;
  color: string;
  points: { x: number; y: number }[];
}

const props = withDefaults(
  defineProps<{ series: Series[]; height?: number; format?: (v: number) => string; zeroLine?: boolean }>(),
  { height: 300, format: (v: number) => String(Math.round(v)), zeroLine: false },
);

const W = 900;
const PAD = { left: 52, right: 16, top: 14, bottom: 30 };

const bounds = computed(() => {
  const all = props.series.flatMap((s) => s.points);
  const maxX = Math.max(1, ...all.map((p) => p.x));
  let minY = Math.min(0, ...all.map((p) => p.y));
  let maxY = Math.max(1, ...all.map((p) => p.y));
  if (props.zeroLine) {
    const m = Math.max(Math.abs(minY), Math.abs(maxY));
    minY = -m;
    maxY = m;
  }
  const step = niceStep((maxY - minY) / 5);
  return { maxX, minY: Math.floor(minY / step) * step, maxY: Math.ceil(maxY / step) * step, step };
});

function niceStep(raw: number) {
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-9)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

const sx = (x: number) => PAD.left + (x / bounds.value.maxX) * (W - PAD.left - PAD.right);
const sy = (y: number) =>
  PAD.top + (1 - (y - bounds.value.minY) / (bounds.value.maxY - bounds.value.minY || 1)) * (props.height - PAD.top - PAD.bottom);

const yTicks = computed(() => {
  const out: number[] = [];
  for (let v = bounds.value.minY; v <= bounds.value.maxY + 1e-9; v += bounds.value.step) out.push(v);
  return out;
});

const xTicks = computed(() => {
  const max = bounds.value.maxX;
  const every = max > 30 ? 5 : max > 14 ? 2 : 1;
  const out: number[] = [];
  for (let m = 0; m <= max; m += every) out.push(m);
  return out;
});

function path(points: { x: number; y: number }[]) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
}
</script>

<template>
  <svg class="chart" :viewBox="`0 0 ${W} ${height}`" :style="{ height: `${height}px` }">
    <g class="grid">
      <g v-for="v in yTicks" :key="`y${v}`">
        <line :x1="PAD.left" :x2="W - PAD.right" :y1="sy(v)" :y2="sy(v)" :class="{ zero: zeroLine && v === 0 }" />
        <text :x="PAD.left - 8" :y="sy(v) + 4" text-anchor="end">{{ format(v) }}</text>
      </g>
      <text v-for="m in xTicks" :key="`x${m}`" :x="sx(m)" :y="height - 8" text-anchor="middle">{{ m }} min</text>
    </g>
    <path
      v-for="s in series"
      :key="s.id"
      :d="path(s.points)"
      fill="none"
      :stroke="s.color"
      stroke-width="2.5"
      stroke-linejoin="round"
      stroke-linecap="round"
    >
      <title>{{ s.label }}</title>
    </path>
  </svg>
</template>

<style scoped>
.chart {
  width: 100%;
  display: block;
}

.grid line {
  stroke: rgb(255 255 255 / 7%);
}

.grid line.zero {
  stroke: rgb(255 255 255 / 25%);
}

.grid text {
  fill: var(--muted);
  font-size: 11px;
}
</style>
