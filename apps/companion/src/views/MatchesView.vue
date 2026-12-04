<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import MatchRowItem from '../components/MatchRow.vue';
import ModeChips from '../components/ModeChips.vue';
import type { MatchRow } from '../lib/api';
import { dayLabel, decimal, kdaRatio, percent, perMinute } from '../lib/format';
import { championsPlayed, filtered, store } from '../lib/store';
import { byDay } from '../lib/stats';

type SortKey = 'date' | 'score' | 'kda' | 'dpm' | 'duration';

const sortKey = ref<SortKey>('date');
const limit = ref(40);
const openKey = ref<string | null>(null);

function toggle(key: string) {
  openKey.value = openKey.value === key ? null : key;
}

const sorters: Record<SortKey, (m: MatchRow) => number> = {
  date: (m) => m.createdAt,
  score: (m) => m.me.score,
  kda: (m) => kdaRatio(m.me.kills, m.me.deaths, m.me.assists),
  dpm: (m) => perMinute(m.me.damage, m.durationSec),
  duration: (m) => m.durationSec,
};

const sorted = computed(() => {
  const f = sorters[sortKey.value];
  return [...filtered.value].sort((a, b) => f(b) - f(a));
});

const visible = computed(() => sorted.value.slice(0, limit.value));
const days = computed(() => (sortKey.value === 'date' ? byDay(visible.value) : null));

watch(filtered, () => (limit.value = 40));
</script>

<template>
  <div>
    <ModeChips />

    <div class="toolbar">
      <h2>Partidas <span class="count">{{ sorted.length }}</span></h2>
      <div class="controls">
        <select v-model.number="store.filters.championId" class="select">
          <option :value="0">Todos los campeones</option>
          <option v-for="c in championsPlayed" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
        <div class="segmented">
          <button
            v-for="o in [
              { id: 'date', label: 'Recientes' },
              { id: 'score', label: 'Score' },
              { id: 'kda', label: 'KDA' },
              { id: 'dpm', label: 'Daño/min' },
              { id: 'duration', label: 'Duración' },
            ] as { id: SortKey; label: string }[]"
            :key="o.id"
            :class="{ active: sortKey === o.id }"
            @click="sortKey = o.id"
          >
            {{ o.label }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="!store.matches.length" class="card empty">
      <strong>Todavía no hay partidas</strong>
      Abre LoL: Squad Stats lee tu historial y lo guarda aquí. La primera vez tarda un minuto.
    </div>
    <div v-else-if="!sorted.length" class="card empty">
      <strong>Sin resultados</strong>
      Ninguna partida coincide con los filtros.
    </div>

    <template v-if="days">
      <section v-for="day in days" :key="day.key" class="day">
        <div class="day-head">
          <span class="day-name">{{ dayLabel(day.first) }}</span>
          <span class="muted">{{ day.rows.length }} partidas</span>
          <span class="win-text">{{ day.totals.wins }}V</span>
          <span class="loss-text">{{ day.totals.losses }}D</span>
          <span class="muted">· {{ percent(day.totals.winRate, 0) }} · {{ decimal(day.totals.kda, 2) }} KDA</span>
          <span class="line"></span>
        </div>
        <div class="list">
          <MatchRowItem v-for="m in day.rows" :key="m.key" :match="m" :open="openKey === m.key" @toggle="toggle(m.key)" />
        </div>
      </section>
    </template>
    <div v-else class="list">
      <MatchRowItem v-for="m in visible" :key="m.key" :match="m" :open="openKey === m.key" @toggle="toggle(m.key)" />
    </div>

    <div v-if="sorted.length > limit" class="more">
      <button class="btn" @click="limit += 40">Mostrar más ({{ sorted.length - limit }} restantes)</button>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

h2 {
  margin: 0;
  font-size: 22px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.count {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--card-2);
  color: var(--muted);
  -webkit-text-fill-color: var(--muted);
}

.controls {
  display: flex;
  gap: 10px;
}

.segmented {
  display: flex;
  padding: 3px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--card);
}

.segmented button {
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  font-weight: 600;
  font-size: 12px;
}

.segmented button.active {
  background: var(--card-2);
  color: var(--cyan);
  box-shadow: inset 0 0 0 1px rgb(51 214 242 / 35%);
}

.day {
  margin-bottom: 22px;
}

.day-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 12px;
}

.day-name {
  font-weight: 800;
  font-size: 14px;
  text-transform: capitalize;
  color: var(--gold-2);
}

.line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, var(--border-2), transparent);
}

.list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.more {
  display: flex;
  justify-content: center;
  padding: 10px 0;
}
</style>
