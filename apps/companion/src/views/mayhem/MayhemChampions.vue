<script setup lang="ts">
import { computed, ref } from 'vue';
import GameIcon from '../../components/GameIcon.vue';
import MatchRowItem from '../../components/MatchRow.vue';
import type { MatchRow } from '../../lib/api';
import { compact, decimal, percent, rarityClass, rarityLabel, times } from '../../lib/format';
import { augment, champion } from '../../lib/store';
import { augmentPairs, best, byAugment, byChampion, byRarity, type Group } from '../../lib/stats';

const props = defineProps<{ rows: MatchRow[] }>();
const focus = defineModel<number | null>('focus', { default: null });

const search = ref('');
const sortKey = ref<'games' | 'winRate' | 'score'>('games');
const openKey = ref<string | null>(null);

const champs = computed(() => {
  const q = search.value.trim().toLowerCase();
  const f = ({ games: (g: Group<number>) => g.totals.games, winRate: (g: Group<number>) => g.totals.winRate, score: (g: Group<number>) => g.totals.avgScore })[sortKey.value];
  return byChampion(props.rows)
    .filter((g) => !q || (champion(g.key)?.name ?? '').toLowerCase().includes(q))
    .sort((a, b) => f(b) - f(a) || b.totals.games - a.totals.games);
});

const selected = computed(() => {
  const all = byChampion(props.rows);
  return all.find((g) => g.key === focus.value) ?? all[0] ?? null;
});

const augs = computed(() => (selected.value ? byAugment(selected.value.rows) : []));
const pairs = computed(() => (selected.value ? augmentPairs(selected.value.rows, 2).slice(0, 6) : []));
const rarities = computed(() => (selected.value ? byRarity(selected.value.rows) : []));
const winner = computed(() => best(augs.value, 2, (g) => g.totals.winRate) ?? best(augs.value, 1, (g) => g.totals.winRate));
const matches = computed(() => selected.value?.rows.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 10) ?? []);
</script>

<template>
  <div class="layout">
    <aside class="card list-panel">
      <input v-model="search" class="input" placeholder="Buscar campeón…" />
      <div class="sort">
        <button :class="{ active: sortKey === 'games' }" @click="sortKey = 'games'">Jugados</button>
        <button :class="{ active: sortKey === 'winRate' }" @click="sortKey = 'winRate'">Win rate</button>
        <button :class="{ active: sortKey === 'score' }" @click="sortKey = 'score'">Score</button>
      </div>
      <div class="champ-list">
        <button
          v-for="g in champs"
          :key="g.key"
          class="champ"
          :class="{ active: selected?.key === g.key }"
          @click="focus = g.key"
        >
          <GameIcon :path="champion(g.key)?.icon" :size="34" />
          <div class="info">
            <strong>{{ champion(g.key)?.name ?? `#${g.key}` }}</strong>
            <span class="faint small">{{ g.totals.games }} · {{ decimal(g.totals.kda, 1) }} KDA</span>
          </div>
          <b :class="g.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ percent(g.totals.winRate, 0) }}</b>
        </button>
      </div>
    </aside>

    <section v-if="selected" class="detail">
      <div class="head card">
        <GameIcon :path="champion(selected.key)?.icon" :size="76" />
        <div class="title">
          <h2>{{ champion(selected.key)?.name }}</h2>
          <span class="muted">{{ selected.totals.games }} partidas en ARAM: Caos</span>
        </div>
        <div class="tiles">
          <div><b :class="selected.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ percent(selected.totals.winRate, 0) }}</b><span>{{ selected.totals.wins }}V {{ selected.totals.losses }}D</span></div>
          <div><b>{{ decimal(selected.totals.kda, 2) }}</b><span>KDA</span></div>
          <div><b>{{ decimal(selected.totals.avgScore) }}</b><span>score</span></div>
          <div><b>{{ compact(selected.totals.damagePerMin) }}</b><span>daño/min</span></div>
          <div><b class="gold-text">{{ selected.totals.mvp }}</b><span>MVP</span></div>
        </div>
      </div>

      <div class="highlight card" v-if="winner">
        <span class="section-label">Con {{ champion(selected.key)?.name }} ganas más con</span>
        <div class="who">
          <GameIcon :path="augment(winner.key)?.icon" :size="44" round :extra-class="rarityClass(augment(winner.key)?.rarity)" />
          <div>
            <strong>{{ augment(winner.key)?.name }}</strong>
            <div class="small faint">{{ rarityLabel(augment(winner.key)?.rarity) }} · {{ times(winner.totals.games) }}</div>
          </div>
          <b class="win-text big">{{ percent(winner.totals.winRate, 0) }}</b>
        </div>
        <div class="rarity-row">
          <span v-for="r in rarities" :key="r.rarity" class="tag" :class="rarityClass(r.rarity)">
            {{ rarityLabel(r.rarity) }}: <b>{{ r.picks ? percent(r.winRate, 0) : '—' }}</b> <span class="faint">({{ r.picks }})</span>
          </span>
        </div>
      </div>

      <div class="split">
        <section class="card block">
          <h3>Aumentos con {{ champion(selected.key)?.name }}</h3>
          <p v-if="!augs.length" class="faint small">Sin aumentos registrados.</p>
          <div v-for="g in augs" :key="g.key" class="aug-line">
            <GameIcon :path="augment(g.key)?.icon" :size="30" round :extra-class="rarityClass(augment(g.key)?.rarity)" />
            <span class="name">{{ augment(g.key)?.name ?? `#${g.key}` }}</span>
            <span class="muted small">{{ g.totals.games }}×</span>
            <div class="wr-bar"><span :style="{ width: percent(g.totals.winRate) }"></span></div>
            <b :class="g.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ percent(g.totals.winRate, 0) }}</b>
            <span class="faint small">{{ decimal(g.totals.avgScore) }}</span>
          </div>
        </section>

        <section class="card block">
          <h3>Mejores parejas</h3>
          <p v-if="!pairs.length" class="faint small">Aparecen cuando repites dos aumentos juntos con este campeón.</p>
          <div v-for="p in pairs" :key="p.key" class="pair">
            <div class="pair-icons">
              <GameIcon
                v-for="id in p.key.split('-').map(Number)"
                :key="id"
                :path="augment(id)?.icon"
                :size="28"
                round
                :title="augment(id)?.name"
                :extra-class="rarityClass(augment(id)?.rarity)"
              />
            </div>
            <span class="name small">{{ p.key.split('-').map((id) => augment(Number(id))?.name ?? id).join(' + ') }}</span>
            <b :class="p.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ percent(p.totals.winRate, 0) }}</b>
          </div>
        </section>
      </div>

      <h3 class="matches-title">Partidas con {{ champion(selected.key)?.name }}</h3>
      <div class="list">
        <MatchRowItem
          v-for="m in matches"
          :key="m.key"
          :match="m"
          :open="openKey === m.key"
          @toggle="openKey = openKey === m.key ? null : m.key"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.layout {
  display: grid;
  grid-template-columns: 290px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.list-panel {
  padding: 12px;
  position: sticky;
  top: 0;
  max-height: calc(100vh - 140px);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sort {
  display: flex;
  gap: 4px;
}

.sort button {
  flex: 1;
  height: 28px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--muted);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.sort button.active {
  color: #fff;
  border-color: var(--purple);
  background: rgb(155 107 255 / 20%);
}

.champ-list {
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.champ {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  text-align: left;
}

.champ:hover {
  background: var(--card-2);
}

.champ.active {
  border-color: rgb(155 107 255 / 60%);
  background: rgb(155 107 255 / 14%);
}

.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.small {
  font-size: 11px;
}

.head {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 16px 20px;
  margin-bottom: 12px;
}

.head :deep(.game-icon) {
  border-radius: 16px;
  box-shadow: 0 0 0 2px rgb(155 107 255 / 50%), 0 0 20px rgb(155 107 255 / 30%);
}

.title h2 {
  margin: 0 0 4px;
  font-size: 26px;
}

.tiles {
  margin-left: auto;
  display: grid;
  grid-template-columns: repeat(5, auto);
  gap: 22px;
}

.tiles div {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.tiles b {
  font-size: 20px;
}

.tiles span {
  font-size: 10px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.highlight {
  padding: 14px 18px;
  margin-bottom: 12px;
  background:
    linear-gradient(90deg, rgb(155 107 255 / 16%), transparent 60%),
    linear-gradient(160deg, var(--card-2), var(--card));
}

.section-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
}

.who {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 8px 0;
}

.big {
  font-size: 24px;
  margin-left: auto;
}

.rarity-row {
  display: flex;
  gap: 8px;
}

.tag {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--card-2);
  border: 1px solid var(--border);
  font-size: 12px;
}

.split {
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 12px;
  margin-bottom: 16px;
}

.block {
  padding: 14px 16px;
}

h3 {
  margin: 0 0 10px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--gold-2);
}

.aug-line {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) 30px 100px 38px 30px;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pair {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
}

.pair-icons {
  display: flex;
}

.pair-icons :deep(.game-icon + .game-icon) {
  margin-left: -6px;
}

.matches-title {
  margin-top: 4px;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
