<script setup lang="ts">
import { computed } from 'vue';
import GameIcon from '../components/GameIcon.vue';
import ModeChips from '../components/ModeChips.vue';
import { categoryLabel, compact, dayLabel, decimal, duration, hours, percent, shortDate } from '../lib/format';
import { byModeAndPatch, champion, store } from '../lib/store';
import { bestDay, counted, records, totals, type RecordEntry } from '../lib/stats';

const rows = byModeAndPatch;
const list = computed(() => records(rows.value));
const pentas = computed(() =>
  counted(rows.value)
    .filter((m) => m.me.pentas > 0)
    .sort((a, b) => b.createdAt - a.createdAt),
);
const t = computed(() => totals(rows.value));
const day = computed(() => bestDay(rows.value));
const firstOfYear = computed(() => {
  const year = new Date().getFullYear();
  return [...rows.value].filter((m) => new Date(m.createdAt).getFullYear() === year).sort((a, b) => a.createdAt - b.createdAt)[0] ?? null;
});

const curious = computed(() => {
  const games = counted(rows.value);
  const sum = (f: (r: (typeof games)[number]) => number) => games.reduce((acc, r) => acc + f(r), 0);
  return [
    { label: 'Segundos de control a enemigos', value: compact(sum((r) => r.me.ccTime)) },
    { label: 'Torres destruidas', value: String(sum((r) => r.me.turretKills)) },
    { label: 'Primeras sangres', value: String(games.filter((r) => r.me.firstBlood).length) },
    { label: 'Daño total a campeones', value: compact(sum((r) => r.me.damage)) },
    { label: 'Curación total', value: compact(sum((r) => r.me.healed)) },
    { label: 'Oro ganado', value: compact(sum((r) => r.me.gold)) },
  ];
});

function show(r: RecordEntry) {
  switch (r.format) {
    case 'compact':
      return compact(r.value);
    case 'decimal':
      return decimal(r.value, 1);
    case 'duration':
      return duration(r.value);
    case 'seconds':
      return `${r.value}s`;
    default:
      return String(r.value);
  }
}
</script>

<template>
  <div>
    <ModeChips />

    <div class="toolbar">
      <h2>Récords</h2>
      <span class="muted">Tus mejores (y peores) momentos · clic para ver la partida</span>
    </div>

    <div v-if="!list.length" class="card empty"><strong>Sin récords</strong>Juega unas partidas primero.</div>

    <template v-else>
      <div class="hall">
        <button v-for="r in list" :key="r.id" class="record card" @click="store.openMatch = r.match.key">
          <GameIcon :path="champion(r.match.me.championId)?.icon" :size="46" />
          <div class="r-info">
            <div class="section-label">{{ r.label }}</div>
            <div class="r-value">{{ show(r) }}</div>
            <div class="faint small">{{ champion(r.match.me.championId)?.name }} · {{ categoryLabel(r.match.category) }} · {{ shortDate(r.match.createdAt) }}</div>
          </div>
        </button>
      </div>

      <div class="split">
        <section class="card block">
          <h3>Pentakills <span class="badge">{{ pentas.length }}</span></h3>
          <p v-if="!pentas.length" class="faint small">Todavía ninguno. Ya caerá.</p>
          <button v-for="m in pentas" :key="m.key" class="penta" @click="store.openMatch = m.key">
            <GameIcon :path="champion(m.me.championId)?.icon" :size="34" round />
            <div>
              <strong>{{ champion(m.me.championId)?.name }}</strong>
              <div class="faint small">{{ categoryLabel(m.category) }} · {{ shortDate(m.createdAt) }}</div>
            </div>
            <span class="pill multi penta">PENTA{{ m.me.pentas > 1 ? ` ×${m.me.pentas}` : '' }}</span>
          </button>
        </section>

        <section class="card block">
          <h3>Datos curiosos</h3>
          <div class="facts">
            <div v-for="c in curious" :key="c.label" class="fact">
              <b>{{ c.value }}</b>
              <span class="muted small">{{ c.label }}</span>
            </div>
          </div>
          <div class="moments">
            <div v-if="day" class="moment">
              <span class="section-label">Tu día más intenso</span>
              <strong class="cap">{{ dayLabel(day.first) }}</strong>
              <span class="muted small">{{ day.rows.length }} partidas · {{ percent(day.totals.winRate, 0) }} WR</span>
            </div>
            <button v-if="firstOfYear" class="moment link" @click="store.openMatch = firstOfYear.key">
              <span class="section-label">Primera partida del año</span>
              <strong>{{ champion(firstOfYear.me.championId)?.name }}</strong>
              <span class="muted small">{{ shortDate(firstOfYear.createdAt) }} · {{ firstOfYear.me.win ? 'Victoria' : 'Derrota' }}</span>
            </button>
            <div class="moment">
              <span class="section-label">Tiempo total</span>
              <strong>{{ hours(t.timePlayed) }}</strong>
              <span class="muted small">{{ t.games }} partidas</span>
            </div>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: baseline;
  gap: 14px;
  margin-bottom: 14px;
}

h2 {
  margin: 0;
  font-size: 22px;
}

.hall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.record {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  text-align: left;
  cursor: pointer;
  transition: transform 0.12s ease, border-color 0.12s ease;
}

.record:hover {
  transform: translateY(-2px);
  border-color: var(--gold);
}

.record :deep(.game-icon) {
  border-radius: 12px;
}

.r-info {
  min-width: 0;
}

.r-value {
  font-size: 22px;
  font-weight: 800;
  background: linear-gradient(180deg, var(--gold-2), var(--gold));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.section-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
}

.small {
  font-size: 11px;
}

.split {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 14px;
}

.block {
  padding: 16px 18px;
}

h3 {
  margin: 0 0 12px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--gold-2);
  display: flex;
  align-items: center;
  gap: 8px;
}

.badge {
  padding: 1px 8px;
  border-radius: 999px;
  background: rgb(255 95 122 / 18%);
  color: var(--red);
}

.penta {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  cursor: pointer;
  text-align: left;
}

.penta:hover {
  background: var(--card-2);
}

.penta .pill {
  margin-left: auto;
}

.facts {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.fact {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.fact b {
  font-size: 20px;
  color: var(--cyan);
}

.moments {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.moment {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--card-2);
  text-align: left;
}

.moment.link {
  cursor: pointer;
}

.moment.link:hover {
  border-color: var(--gold);
}

.cap {
  text-transform: capitalize;
}
</style>
