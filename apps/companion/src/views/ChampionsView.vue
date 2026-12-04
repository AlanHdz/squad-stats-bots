<script setup lang="ts">
import { computed, ref } from 'vue';
import GameIcon from '../components/GameIcon.vue';
import ModeChips from '../components/ModeChips.vue';
import SideDrawer from '../components/SideDrawer.vue';
import StatRing from '../components/StatRing.vue';
import { compact, decimal, percent, rarityClass, shortDate, times } from '../lib/format';
import { augment, byModeAndPatch, champion, store } from '../lib/store';
import { augmentPairs, byAugment, byChampion, records, type Group } from '../lib/stats';

type SortKey = 'games' | 'winRate' | 'kda' | 'score' | 'dpm';
const sortKey = ref<SortKey>('games');
const search = ref('');

const sorters: Record<SortKey, (g: Group<number>) => number> = {
  games: (g) => g.totals.games,
  winRate: (g) => g.totals.winRate,
  kda: (g) => g.totals.kda,
  score: (g) => g.totals.avgScore,
  dpm: (g) => g.totals.damagePerMin,
};

const groups = computed(() => {
  const f = sorters[sortKey.value];
  const q = search.value.trim().toLowerCase();
  return byChampion(byModeAndPatch.value)
    .filter((g) => !q || (champion(g.key)?.name ?? '').toLowerCase().includes(q))
    .sort((a, b) => f(b) - f(a) || b.totals.games - a.totals.games);
});

const selected = computed(() => groups.value.find((g) => g.key === store.openChampion) ?? byChampion(byModeAndPatch.value).find((g) => g.key === store.openChampion) ?? null);
const selectedAugments = computed(() => (selected.value ? byAugment(selected.value.rows).slice(0, 12) : []));
const selectedPairs = computed(() => (selected.value ? augmentPairs(selected.value.rows, 2).slice(0, 6) : []));
const selectedRecords = computed(() =>
  selected.value ? records(selected.value.rows).filter((r) => ['kills', 'damage', 'score', 'kda'].includes(r.id)) : [],
);

function topAugments(g: Group<number>) {
  return byAugment(g.rows).slice(0, 4);
}

function openMatches(id: number) {
  store.filters.championId = id;
  store.openChampion = null;
  store.view = 'matches';
}
</script>

<template>
  <div>
    <ModeChips />

    <div class="toolbar">
      <h2>Campeones <span class="count">{{ groups.length }}</span></h2>
      <div class="controls">
        <input v-model="search" class="input" placeholder="Buscar campeón…" />
        <select v-model="sortKey" class="select">
          <option value="games">Más jugados</option>
          <option value="winRate">Win rate</option>
          <option value="kda">KDA</option>
          <option value="score">Score</option>
          <option value="dpm">Daño por minuto</option>
        </select>
      </div>
    </div>

    <div v-if="!groups.length" class="card empty"><strong>Sin campeones</strong>Juega o cambia el modo.</div>

    <div class="grid">
      <button v-for="g in groups" :key="g.key" class="champ card" @click="store.openChampion = g.key">
        <div class="top">
          <GameIcon :path="champion(g.key)?.icon" :size="54" />
          <div class="info">
            <div class="name">{{ champion(g.key)?.name ?? `#${g.key}` }}</div>
            <div class="muted small">{{ g.totals.games }} partidas · {{ g.totals.wins }}V {{ g.totals.losses }}D</div>
          </div>
          <StatRing :value="g.totals.winRate" :size="50" :stroke="5" :color="g.totals.winRate >= 0.5 ? 'var(--green)' : 'var(--red)'" track="var(--card-2)">
            <strong class="small">{{ percent(g.totals.winRate, 0) }}</strong>
          </StatRing>
        </div>
        <div class="stats">
          <div><b>{{ decimal(g.totals.kda, 2) }}</b><span>KDA</span></div>
          <div><b>{{ decimal(g.totals.avgScore) }}</b><span>score</span></div>
          <div><b>{{ compact(g.totals.damagePerMin) }}</b><span>daño/min</span></div>
          <div><b class="gold-text">{{ g.totals.mvp }}</b><span>MVP</span></div>
        </div>
        <div v-if="topAugments(g).length" class="augs">
          <GameIcon
            v-for="a in topAugments(g)"
            :key="a.key"
            :path="augment(a.key)?.icon"
            :size="22"
            round
            :title="`${augment(a.key)?.name} · ${times(a.totals.games)} · ${percent(a.totals.winRate, 0)}`"
            :extra-class="rarityClass(augment(a.key)?.rarity)"
          />
          <span class="faint small">aumentos favoritos</span>
        </div>
      </button>
    </div>

    <SideDrawer v-if="store.openChampion !== null && selected" :width="720" @close="store.openChampion = null">
      <div class="d-head">
        <GameIcon :path="champion(selected.key)?.icon" :size="72" />
        <div>
          <h2>{{ champion(selected.key)?.name }}</h2>
          <div class="muted">{{ selected.totals.games }} partidas · {{ percent(selected.totals.winRate) }} WR · {{ decimal(selected.totals.kda, 2) }} KDA</div>
          <button class="btn small" @click="openMatches(selected.key)">Ver sus partidas →</button>
        </div>
      </div>

      <div class="d-tiles">
        <div class="card"><span>Score</span><b>{{ decimal(selected.totals.avgScore) }}</b></div>
        <div class="card"><span>Daño/min</span><b>{{ compact(selected.totals.damagePerMin) }}</b></div>
        <div class="card"><span>% del daño</span><b>{{ percent(selected.totals.damageShare, 0) }}</b></div>
        <div class="card"><span>KP</span><b>{{ percent(selected.totals.killParticipation, 0) }}</b></div>
        <div class="card"><span>MVP / ACE</span><b>{{ selected.totals.mvp }} / {{ selected.totals.ace }}</b></div>
        <div class="card"><span>Multikills</span><b>{{ selected.totals.multikills }}</b></div>
      </div>

      <template v-if="selectedRecords.length">
        <h3>Mejores partidas</h3>
        <div class="d-records">
          <button v-for="r in selectedRecords" :key="r.id" class="card rec" @click="store.openMatch = r.match.key">
            <span class="muted small">{{ r.label }}</span>
            <b>{{ r.format === 'compact' ? compact(r.value) : r.format === 'decimal' ? decimal(r.value, 1) : r.value }}</b>
            <span class="faint small">{{ shortDate(r.match.createdAt) }}</span>
          </button>
        </div>
      </template>

      <template v-if="selectedAugments.length">
        <h3>Aumentos con {{ champion(selected.key)?.name }}</h3>
        <div class="aug-list">
          <div v-for="a in selectedAugments" :key="a.key" class="aug-row">
            <GameIcon :path="augment(a.key)?.icon" :size="30" round :extra-class="rarityClass(augment(a.key)?.rarity)" />
            <span class="aug-name">{{ augment(a.key)?.name ?? `#${a.key}` }}</span>
            <span class="muted small">{{ a.totals.games }}×</span>
            <div class="wr-bar"><span :style="{ width: percent(a.totals.winRate) }"></span></div>
            <span :class="a.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'" class="small">{{ percent(a.totals.winRate, 0) }}</span>
          </div>
        </div>
      </template>

      <template v-if="selectedPairs.length">
        <h3>Mejores combinaciones</h3>
        <div class="aug-list">
          <div v-for="p in selectedPairs" :key="p.key" class="aug-row pair">
            <div class="pair-icons">
              <GameIcon
                v-for="id in p.key.split('-').map(Number)"
                :key="id"
                :path="augment(id)?.icon"
                :size="26"
                round
                :title="augment(id)?.name"
                :extra-class="rarityClass(augment(id)?.rarity)"
              />
            </div>
            <span class="aug-name small">{{ p.key.split('-').map((id) => augment(Number(id))?.name ?? id).join(' + ') }}</span>
            <span class="muted small">{{ p.totals.games }}×</span>
            <div class="wr-bar"><span :style="{ width: percent(p.totals.winRate) }"></span></div>
            <span :class="p.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'" class="small">{{ percent(p.totals.winRate, 0) }}</span>
          </div>
        </div>
      </template>
    </SideDrawer>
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
  -webkit-text-fill-color: var(--muted);
}

.controls {
  display: flex;
  gap: 10px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 12px;
}

.champ {
  text-align: left;
  padding: 14px;
  cursor: pointer;
  transition: transform 0.12s ease, border-color 0.12s ease;
}

.champ:hover {
  transform: translateY(-2px);
  border-color: var(--gold);
}

.top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.top :deep(.game-icon) {
  border-radius: 12px;
}

.info {
  flex: 1;
  min-width: 0;
}

.name {
  font-size: 15px;
  font-weight: 700;
}

.small {
  font-size: 11px;
}

.stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  margin: 12px 0 10px;
  padding: 8px 0;
  border-top: 1px dashed var(--border);
  border-bottom: 1px dashed var(--border);
}

.stats div {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stats span {
  font-size: 10px;
  color: var(--muted);
}

.augs {
  display: flex;
  align-items: center;
  gap: 4px;
}

.augs .faint {
  margin-left: 6px;
}

.d-head {
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 18px;
}

.d-head :deep(.game-icon) {
  border-radius: 16px;
  box-shadow: var(--glow-gold);
}

.d-head h2 {
  font-size: 26px;
}

.d-head .btn {
  margin-top: 8px;
}

.d-tiles {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-bottom: 18px;
}

.d-tiles .card {
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.d-tiles span {
  font-size: 10px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.d-tiles b {
  font-size: 18px;
}

h3 {
  margin: 18px 0 10px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--gold-2);
}

.d-records {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.rec {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  text-align: left;
  cursor: pointer;
}

.rec b {
  font-size: 18px;
}

.aug-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.aug-row {
  display: grid;
  grid-template-columns: 30px 1fr 34px 120px 40px;
  align-items: center;
  gap: 10px;
}

.aug-row.pair {
  grid-template-columns: 56px 1fr 34px 120px 40px;
}

.pair-icons {
  display: flex;
  gap: 2px;
}

.aug-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
