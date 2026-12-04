<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import MatchRowItem from '../../components/MatchRow.vue';
import type { MatchRow } from '../../lib/api';
import { dayLabel, decimal, percent } from '../../lib/format';
import { champion } from '../../lib/store';
import { byDay } from '../../lib/stats';

const props = defineProps<{ rows: MatchRow[] }>();

const championId = ref(0);
const result = ref<'all' | 'win' | 'loss'>('all');
const limit = ref(30);
const openKey = ref<string | null>(null);

const champions = computed(() =>
  [...new Set(props.rows.map((m) => m.me.championId))]
    .map((id) => ({ id, name: champion(id)?.name ?? `#${id}` }))
    .sort((a, b) => a.name.localeCompare(b.name)),
);

const filtered = computed(() =>
  props.rows
    .filter((m) => championId.value === 0 || m.me.championId === championId.value)
    .filter((m) => result.value === 'all' || (result.value === 'win' ? m.me.win : !m.me.win)),
);

const days = computed(() => byDay(filtered.value.slice(0, limit.value)));

watch(filtered, () => (limit.value = 30));
</script>

<template>
  <div>
    <div class="toolbar">
      <div class="segmented">
        <button :class="{ active: result === 'all' }" @click="result = 'all'">Todas</button>
        <button :class="{ active: result === 'win' }" @click="result = 'win'">Victorias</button>
        <button :class="{ active: result === 'loss' }" @click="result = 'loss'">Derrotas</button>
      </div>
      <select v-model.number="championId" class="select">
        <option :value="0">Todos los campeones</option>
        <option v-for="c in champions" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </div>

    <p v-if="!filtered.length" class="card empty-small faint">Ninguna partida coincide.</p>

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
        <MatchRowItem
          v-for="m in day.rows"
          :key="m.key"
          :match="m"
          :open="openKey === m.key"
          @toggle="openKey = openKey === m.key ? null : m.key"
        />
      </div>
    </section>

    <div v-if="filtered.length > limit" class="more">
      <button class="btn" @click="limit += 30">Mostrar más ({{ filtered.length - limit }} restantes)</button>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  margin-bottom: 14px;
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
  padding: 0 14px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  font-weight: 600;
  font-size: 12px;
}

.segmented button.active {
  background: rgb(155 107 255 / 22%);
  color: #fff;
  box-shadow: inset 0 0 0 1px rgb(155 107 255 / 50%);
}

.empty-small {
  padding: 20px;
  text-align: center;
}

.day {
  margin-bottom: 20px;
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
