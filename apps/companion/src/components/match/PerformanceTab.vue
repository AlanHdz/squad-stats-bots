<script setup lang="ts">
import { computed, ref } from 'vue';
import type { GameView, PlayerLine } from '../../lib/api';
import { decimal, kdaRatio } from '../../lib/format';
import { champion, store } from '../../lib/store';
import GameIcon from '../GameIcon.vue';

const props = defineProps<{ game: GameView }>();

type Key = 'kills' | 'kda' | 'damage' | 'taken' | 'healed' | 'gold' | 'vision' | 'cs' | 'score';

const columns: { id: Key; label: string; value: (p: PlayerLine) => number; digits?: number }[] = [
  { id: 'kills', label: 'Kills', value: (p) => p.kills },
  { id: 'kda', label: 'KDA', value: (p) => kdaRatio(p.kills, p.deaths, p.assists), digits: 2 },
  { id: 'damage', label: 'Daño', value: (p) => p.damage },
  { id: 'taken', label: 'Recibido', value: (p) => p.taken + p.mitigated },
  { id: 'healed', label: 'Curación', value: (p) => p.healed },
  { id: 'gold', label: 'Oro', value: (p) => p.gold },
  { id: 'vision', label: 'Visión', value: (p) => p.vision },
  { id: 'cs', label: 'CS', value: (p) => p.cs },
  { id: 'score', label: 'Score', value: (p) => p.score, digits: 1 },
];

const sortKey = ref<Key>('damage');
const column = computed(() => columns.find((c) => c.id === sortKey.value)!);
const rows = computed(() => [...props.game.players].sort((a, b) => column.value.value(b) - column.value.value(a)));
const max = computed(() => Math.max(1e-9, ...props.game.players.map((p) => column.value.value(p))));

function show(c: (typeof columns)[number], p: PlayerLine) {
  const v = c.value(p);
  return c.digits ? decimal(v, c.digits) : Math.round(v).toLocaleString('es-MX');
}
</script>

<template>
  <div class="perf">
    <div class="head">
      <span class="left">Jugador</span>
      <button v-for="c in columns" :key="c.id" :class="{ active: sortKey === c.id }" @click="sortKey = c.id">{{ c.label }}</button>
    </div>
    <div v-for="p in rows" :key="p.participantId" class="row" :class="[p.win ? 'win' : 'loss', { me: p.puuid === store.puuid }]">
      <div class="who">
        <GameIcon :path="champion(p.championId)?.icon" :size="30" />
        <div class="name">
          <div class="ellipsis"><strong>{{ p.gameName || 'Jugador' }}</strong> <span class="faint">#{{ p.tagLine }}</span></div>
          <div class="bar"><span :style="{ width: `${(column.value(p) / max) * 100}%` }"></span></div>
        </div>
      </div>
      <span v-for="c in columns" :key="c.id" class="cell" :class="{ active: sortKey === c.id }">{{ show(c, p) }}</span>
    </div>
  </div>
</template>

<style scoped>
.head,
.row {
  display: grid;
  grid-template-columns: minmax(240px, 1.8fr) repeat(9, minmax(64px, 1fr));
  align-items: center;
  gap: 4px;
}

.head {
  padding: 0 10px 8px;
  font-size: 11px;
  color: var(--muted);
}

.head button {
  border: 0;
  background: transparent;
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  padding: 6px 0;
  border-bottom: 2px solid transparent;
}

.head button.active {
  color: var(--gold-2);
  border-bottom-color: var(--gold);
}

.row {
  padding: 8px 10px;
  border-radius: 10px;
  margin-bottom: 4px;
}

.row.win {
  background: rgb(51 214 242 / 7%);
}

.row.loss {
  background: rgb(255 95 122 / 7%);
}

.row.me {
  box-shadow: inset 3px 0 0 var(--gold);
}

.who {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.name {
  flex: 1;
  min-width: 0;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bar {
  height: 4px;
  border-radius: 2px;
  background: var(--bg);
  margin-top: 5px;
  overflow: hidden;
}

.bar span {
  display: block;
  height: 100%;
}

.win .bar span {
  background: var(--cyan);
}

.loss .bar span {
  background: var(--red);
}

.cell {
  text-align: center;
  font-size: 13px;
  color: var(--muted);
}

.cell.active {
  color: var(--text);
  font-weight: 800;
  background: rgb(255 255 255 / 4%);
  border-radius: 6px;
  padding: 4px 0;
}
</style>
