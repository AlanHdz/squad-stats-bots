<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { GameView, PlayerFrame, TimelineView } from '../../lib/api';
import { compact } from '../../lib/format';
import { champion, store } from '../../lib/store';
import GameIcon from '../GameIcon.vue';
import LineChart, { type Series } from '../LineChart.vue';
import { playerColor, teamsOf } from './teams';

const props = defineProps<{ game: GameView; timeline: TimelineView }>();

type Metric = 'gold' | 'xp' | 'cs' | 'level' | 'advantage';

const metrics: { id: Metric; label: string }[] = [
  { id: 'gold', label: 'Oro' },
  { id: 'xp', label: 'Experiencia' },
  { id: 'cs', label: 'CS' },
  { id: 'level', label: 'Nivel' },
  { id: 'advantage', label: 'Ventaja de oro' },
];

const metric = ref<Metric>('gold');
const selected = ref<Set<number>>(new Set());

watch(
  () => props.game,
  (g) => {
    const mine = g.players.find((p) => p.puuid === store.puuid);
    selected.value = new Set(mine ? [mine.participantId] : g.players.slice(0, 1).map((p) => p.participantId));
  },
  { immediate: true },
);

const teams = computed(() => teamsOf(props.game));
const order = computed(() => teams.value.flatMap((t) => t.players.map((p) => p.participantId)));

function toggle(id: number) {
  const next = new Set(selected.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  selected.value = next;
}

function value(f: PlayerFrame, m: Exclude<Metric, 'advantage'>) {
  return f[m];
}

const series = computed<Series[]>(() => {
  const frames = props.timeline.frames;
  if (metric.value === 'advantage') {
    const [a, b] = teams.value;
    if (!a || !b) return [];
    const ids = (t: typeof a) => new Set(t.players.map((p) => p.participantId));
    const aIds = ids(a);
    const bIds = ids(b);
    return [
      {
        id: 'adv',
        label: `${a.name} − ${b.name}`,
        color: 'var(--gold)',
        points: frames.map((fr) => ({
          x: fr.atMs / 60000,
          y:
            fr.players.filter((p) => aIds.has(p.participantId)).reduce((acc, p) => acc + p.gold, 0) -
            fr.players.filter((p) => bIds.has(p.participantId)).reduce((acc, p) => acc + p.gold, 0),
        })),
      },
    ];
  }
  const m = metric.value;
  return [...selected.value].map((id) => {
    const p = props.game.players.find((x) => x.participantId === id);
    return {
      id: String(id),
      label: p?.gameName ?? String(id),
      color: playerColor(order.value.indexOf(id)),
      points: frames.map((fr) => ({
        x: fr.atMs / 60000,
        y: value(fr.players.find((x) => x.participantId === id) ?? ({ gold: 0, xp: 0, cs: 0, level: 0 } as PlayerFrame), m),
      })),
    };
  });
});

const format = computed(() => (metric.value === 'level' || metric.value === 'cs' ? (v: number) => String(Math.round(v)) : (v: number) => compact(v)));
</script>

<template>
  <div class="metrics">
    <nav class="sub">
      <button v-for="m in metrics" :key="m.id" :class="{ active: metric === m.id }" @click="metric = m.id">{{ m.label }}</button>
    </nav>

    <div v-if="metric !== 'advantage'" class="pickers">
      <div v-for="t in teams" :key="t.id" class="side" :class="t.id === 100 ? 'blue' : 'red'">
        <button
          v-for="p in t.players"
          :key="p.participantId"
          :class="{ active: selected.has(p.participantId) }"
          :style="selected.has(p.participantId) ? { borderColor: playerColor(order.indexOf(p.participantId)) } : {}"
          :title="p.gameName"
          @click="toggle(p.participantId)"
        >
          <GameIcon :path="champion(p.championId)?.icon" :size="34" />
        </button>
      </div>
    </div>
    <p v-else class="muted small legend">
      Arriba de la línea central: ventaja del {{ teams[0]?.name.toLowerCase() }}. Abajo: ventaja del {{ teams[1]?.name.toLowerCase() }}.
    </p>

    <div class="chart-box">
      <LineChart v-if="series.length" :series="series" :format="format" :zero-line="metric === 'advantage'" :height="320" />
      <p v-else class="faint empty">Elige al menos un campeón arriba.</p>
    </div>

    <div v-if="metric !== 'advantage' && series.length" class="legend-list">
      <span v-for="s in series" :key="s.id" class="key"><i :style="{ background: s.color }"></i>{{ s.label }}</span>
    </div>
  </div>
</template>

<style scoped>
.sub {
  display: flex;
  justify-content: center;
  gap: 4px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 14px;
}

.sub button {
  padding: 8px 18px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font-weight: 700;
  cursor: pointer;
  border-bottom: 2px solid transparent;
}

.sub button.active {
  color: var(--cyan);
  border-bottom-color: var(--cyan);
}

.pickers {
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
}

.side {
  display: flex;
  gap: 6px;
}

.side button {
  padding: 2px;
  border-radius: 10px;
  border: 2px solid transparent;
  background: transparent;
  cursor: pointer;
  opacity: 0.45;
}

.side button.active {
  opacity: 1;
}

.side button:hover {
  opacity: 1;
}

.chart-box {
  padding: 12px 8px 4px;
  border-radius: 12px;
  background: var(--card);
  border: 1px solid var(--border);
}

.legend {
  margin: 0 0 10px;
}

.small {
  font-size: 12px;
}

.empty {
  text-align: center;
  padding: 60px;
}

.legend-list {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 10px;
  font-size: 12px;
  color: var(--muted);
}

.key {
  display: flex;
  align-items: center;
  gap: 6px;
}

.key i {
  width: 12px;
  height: 3px;
  border-radius: 2px;
}
</style>
