<script setup lang="ts">
import { computed } from 'vue';
import GameIcon from '../components/GameIcon.vue';
import ModeChips from '../components/ModeChips.vue';
import RankPanel from '../components/RankPanel.vue';
import StatRing from '../components/StatRing.vue';
import TrendLine from '../components/TrendLine.vue';
import { profileIconPath } from '../lib/api';
import { MONTHS, WEEKDAYS, categoryLabel, compact, decimal, hours, percent, streakLabel } from '../lib/format';
import { account, byModeAndPatch, champion, store } from '../lib/store';
import { byCategory, byMonth, counted, heatmap, streaks, totals } from '../lib/stats';

const rows = byModeAndPatch;
const t = computed(() => totals(rows.value));
const s = computed(() => streaks(rows.value));
const recent = computed(() => counted(rows.value).slice(0, 20).reverse());
const modes = computed(() => byCategory(store.matches));
const heat = computed(() => heatmap(rows.value));
const year = new Date().getFullYear();
const months = computed(() => byMonth(rows.value, year));
const maxMonth = computed(() => Math.max(1, ...months.value.map((m) => m.seconds)));
const BLOCKS = ['0h', '3h', '6h', '9h', '12h', '15h', '18h', '21h'];

const tiles = computed(() => [
  { label: 'KDA', value: decimal(t.value.kda, 2), sub: `${decimal(t.value.avgKills)} / ${decimal(t.value.avgDeaths)} / ${decimal(t.value.avgAssists)}` },
  { label: 'Score', value: decimal(t.value.avgScore), sub: `${t.value.mvp} MVP · ${t.value.ace} ACE` },
  { label: 'Daño / min', value: compact(t.value.damagePerMin), sub: `${compact(t.value.avgDamage)} por partida` },
  { label: '% del daño', value: percent(t.value.damageShare, 0), sub: 'de tu equipo' },
  { label: 'Participación', value: percent(t.value.killParticipation, 0), sub: 'en kills' },
  { label: 'Oro / min', value: compact(t.value.goldPerMin), sub: `${decimal(t.value.csPerMin)} CS/min` },
  { label: 'Multikills', value: String(t.value.multikills), sub: `${t.value.triples}T · ${t.value.quadras}Q · ${t.value.pentas}P` },
  { label: 'Tiempo jugado', value: hours(t.value.timePlayed), sub: `${t.value.games} partidas` },
]);

function heatColor(c: { games: number; wins: number }) {
  if (!c.games) return 'transparent';
  const alpha = 0.15 + 0.85 * (c.games / heat.value.max);
  const wr = c.wins / c.games;
  return wr >= 0.5 ? `rgb(62 229 155 / ${alpha})` : `rgb(255 95 122 / ${alpha})`;
}

function openMode(category: string) {
  store.filters.category = category;
  store.view = 'matches';
}
</script>

<template>
  <div class="overview">
    <ModeChips />

    <section class="hero card">
      <div class="identity">
        <GameIcon :path="account ? profileIconPath(account.profileIcon) : null" :size="72" round />
        <div>
          <div class="name">{{ account?.gameName ?? 'Sin cuenta' }}<span class="faint">#{{ account?.tagLine }}</span></div>
          <div class="muted">{{ t.games }} partidas · {{ hours(t.timePlayed) }}</div>
          <div class="streak" :class="s.currentWin ? 'up' : 'down'" v-if="t.games">
            {{ s.currentWin ? '🔥' : '🧊' }} {{ streakLabel(s.current, s.currentWin) }}
          </div>
          <div class="faint small" v-if="t.games">Mejor racha: {{ s.bestWin }} V · Peor: {{ s.worstLoss }} D</div>
        </div>
      </div>

      <StatRing :value="t.winRate" :size="128" :stroke="11" color="url(#wr-gradient)">
        <div>
          <div class="wr">{{ percent(t.winRate, 1) }}</div>
          <div class="muted small"><span class="win-text">{{ t.wins }}V</span> · <span class="loss-text">{{ t.losses }}D</span></div>
        </div>
      </StatRing>
      <svg width="0" height="0" class="defs">
        <defs>
          <linearGradient id="wr-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#3ee59b" />
            <stop offset="100%" stop-color="#33d6f2" />
          </linearGradient>
        </defs>
      </svg>

      <div class="trend">
        <div class="section-label">Score · últimas {{ recent.length }} partidas</div>
        <TrendLine
          v-if="recent.length"
          :points="recent.map((r) => ({ value: r.me.score, good: r.me.win, label: `${champion(r.me.championId)?.name ?? ''} · ${decimal(r.me.score)}` }))"
          :min="0"
          :max="10"
          :height="96"
        />
        <div v-else class="faint">Sin partidas todavía.</div>
      </div>
    </section>

    <div class="tiles">
      <div v-for="tile in tiles" :key="tile.label" class="tile card">
        <div class="section-label">{{ tile.label }}</div>
        <div class="tile-value">{{ tile.value }}</div>
        <div class="faint small">{{ tile.sub }}</div>
      </div>
    </div>

    <div class="split">
      <section class="card block">
        <h3>Clasificatorias</h3>
        <RankPanel />
      </section>

      <section class="card block">
        <h3>Por modo</h3>
        <div class="modes">
          <button v-for="g in modes" :key="g.key" class="mode-row" @click="openMode(g.key)">
            <span class="mode-name">{{ categoryLabel(g.key) }}</span>
            <span class="muted small">{{ g.totals.games }}</span>
            <div class="wr-bar"><span :style="{ width: percent(g.totals.winRate) }"></span></div>
            <span :class="g.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'" class="mode-wr">{{ percent(g.totals.winRate, 0) }}</span>
            <span class="faint small">{{ decimal(g.totals.kda, 1) }} KDA</span>
          </button>
        </div>
      </section>
    </div>

    <div class="split">
      <section class="card block">
        <h3>¿Cuándo juegas mejor?</h3>
        <div class="heat">
          <div></div>
          <div v-for="b in BLOCKS" :key="b" class="heat-head">{{ b }}</div>
          <template v-for="(row, day) in heat.cells" :key="day">
            <div class="heat-day">{{ WEEKDAYS[day] }}</div>
            <div
              v-for="(c, block) in row"
              :key="block"
              class="heat-cell"
              :style="{ background: heatColor(c) }"
              :title="c.games ? `${WEEKDAYS[day]} ${BLOCKS[block]}: ${c.games} partidas · ${percent(c.wins / c.games, 0)} WR` : 'Sin partidas'"
            ></div>
          </template>
        </div>
        <p v-if="heat.best" class="muted small">
          Tu mejor horario: <strong class="gold-text">{{ WEEKDAYS[heat.best.day] }} {{ BLOCKS[heat.best.block] }}–{{ (heat.best.block + 1) * 3 }}h</strong>
          con {{ percent(heat.best.winRate, 0) }} de victorias ({{ heat.best.games }} partidas).
        </p>
      </section>

      <section class="card block">
        <h3>Tu {{ year }} mes a mes</h3>
        <div class="months">
          <div v-for="m in months" :key="m.month" class="month" :title="`${m.games} partidas · ${hours(m.seconds)}`">
            <div class="bar-wrap">
              <div class="bar" :style="{ height: `${(m.seconds / maxMonth) * 100}%` }"></div>
            </div>
            <GameIcon v-if="m.topChampion" :path="champion(m.topChampion)?.icon" :size="20" round :title="champion(m.topChampion)?.name" />
            <div v-else class="no-champ"></div>
            <div class="faint tiny">{{ MONTHS[m.month] }}</div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) auto minmax(300px, 1.3fr);
  align-items: center;
  gap: 28px;
  padding: 22px 26px;
  background:
    radial-gradient(500px 200px at 50% 0%, rgb(242 194 79 / 10%), transparent 70%),
    linear-gradient(160deg, var(--card-2), var(--card) 60%);
}

.identity {
  display: flex;
  align-items: center;
  gap: 16px;
}

.identity :deep(.game-icon) {
  box-shadow: var(--glow-gold);
  border-color: var(--gold);
}

.name {
  font-size: 20px;
  font-weight: 800;
}

.streak {
  display: inline-block;
  margin: 8px 0 4px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.streak.up {
  background: rgb(62 229 155 / 14%);
  color: var(--green);
}

.streak.down {
  background: rgb(255 95 122 / 14%);
  color: var(--red);
}

.wr {
  font-size: 24px;
  font-weight: 800;
}

.defs {
  position: absolute;
}

.section-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
  margin-bottom: 6px;
}

.small {
  font-size: 11px;
}

.tiny {
  font-size: 10px;
}

.tiles {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 10px;
  margin: 14px 0;
}

.tile {
  padding: 12px 14px;
}

.tile-value {
  font-size: 20px;
  font-weight: 800;
  margin-bottom: 2px;
}

.split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-bottom: 14px;
}

.block {
  padding: 16px 18px;
}

h3 {
  margin: 0 0 12px;
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--gold-2);
}

.modes {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mode-row {
  display: grid;
  grid-template-columns: 1fr 34px 1.2fr 42px 64px;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
}

.mode-row:hover {
  background: var(--card-2);
}

.mode-name {
  font-weight: 600;
}

.mode-wr {
  text-align: right;
  font-weight: 700;
}

.heat {
  display: grid;
  grid-template-columns: 34px repeat(8, 1fr);
  gap: 4px;
  margin-bottom: 10px;
}

.heat-head,
.heat-day {
  font-size: 10px;
  color: var(--muted);
  display: grid;
  place-items: center;
}

.heat-cell {
  height: 20px;
  border-radius: 5px;
  border: 1px solid var(--border);
}

.months {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 6px;
  align-items: end;
}

.month {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}

.bar-wrap {
  height: 110px;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.bar {
  width: 70%;
  min-height: 2px;
  border-radius: 6px 6px 2px 2px;
  background: linear-gradient(180deg, var(--gold-2), var(--purple));
}

.no-champ {
  width: 20px;
  height: 20px;
}
</style>
