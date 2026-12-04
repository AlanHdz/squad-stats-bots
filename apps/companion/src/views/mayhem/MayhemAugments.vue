<script setup lang="ts">
import { computed, ref } from 'vue';
import GameIcon from '../../components/GameIcon.vue';
import type { MatchRow } from '../../lib/api';
import { decimal, percent, rarityClass, rarityLabel, tagLabel, times } from '../../lib/format';
import { augment, champion } from '../../lib/store';
import { augmentPairs, byAugment, byChampion, byRarity, byTag, type Group } from '../../lib/stats';

const props = defineProps<{ rows: MatchRow[] }>();
const emit = defineEmits<{ champion: [id: number] }>();

type SortKey = 'games' | 'winRate' | 'score';
const sortKey = ref<SortKey>('games');
const rarity = ref('all');
const minGames = ref(1);
const search = ref('');

const sorters: Record<SortKey, (g: Group<number>) => number> = {
  games: (g) => g.totals.games,
  winRate: (g) => g.totals.winRate,
  score: (g) => g.totals.avgScore,
};

const groups = computed(() => byAugment(props.rows));

const list = computed(() => {
  const f = sorters[sortKey.value];
  const q = search.value.trim().toLowerCase();
  return groups.value
    .filter((g) => g.totals.games >= minGames.value)
    .filter((g) => rarity.value === 'all' || augment(g.key)?.rarity === rarity.value)
    .filter((g) => !q || (augment(g.key)?.name ?? '').toLowerCase().includes(q))
    .sort((a, b) => f(b) - f(a) || b.totals.games - a.totals.games);
});

const rarities = computed(() => byRarity(props.rows));
const tags = computed(() => byTag(props.rows));
const pairs = computed(() => augmentPairs(props.rows, 2).slice(0, 10));

function bestChampion(g: Group<number>) {
  const champs = byChampion(g.rows);
  return champs.sort((a, b) => b.totals.winRate - a.totals.winRate || b.totals.games - a.totals.games)[0];
}
</script>

<template>
  <div>
    <div class="summary">
      <button
        v-for="r in rarities"
        :key="r.rarity"
        class="rarity card"
        :class="[rarityClass(r.rarity), { active: rarity === r.rarity }]"
        @click="rarity = rarity === r.rarity ? 'all' : r.rarity"
      >
        <span class="r-name">{{ rarityLabel(r.rarity) }}</span>
        <b>{{ r.picks ? percent(r.winRate, 0) : '—' }}</b>
        <span class="muted small">{{ r.picks }} elegidos</span>
      </button>
      <div class="tags card">
        <div class="section-label">Win rate por tipo de aumento</div>
        <div class="tag-list">
          <span v-for="t in tags" :key="t.tag" class="tag" :title="`${t.picks} elegidos`">
            {{ tagLabel(t.tag) }} <b :class="t.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ percent(t.winRate, 0) }}</b>
          </span>
        </div>
      </div>
    </div>

    <div class="layout">
      <section>
        <div class="list-head">
          <div class="segmented">
            <button :class="{ active: sortKey === 'games' }" @click="sortKey = 'games'">Más elegidos</button>
            <button :class="{ active: sortKey === 'winRate' }" @click="sortKey = 'winRate'">Win rate</button>
            <button :class="{ active: sortKey === 'score' }" @click="sortKey = 'score'">Score</button>
          </div>
          <div class="controls">
            <input v-model="search" class="input" placeholder="Buscar aumento…" />
            <select v-model.number="minGames" class="select">
              <option :value="1">Mín. 1 partida</option>
              <option :value="2">Mín. 2</option>
              <option :value="3">Mín. 3</option>
              <option :value="5">Mín. 5</option>
            </select>
          </div>
        </div>
        <p v-if="!list.length" class="card empty-small faint">Ningún aumento coincide con los filtros.</p>
        <div class="aug-grid">
          <div v-for="g in list" :key="g.key" class="aug card">
            <GameIcon :path="augment(g.key)?.icon" :size="44" round :extra-class="rarityClass(augment(g.key)?.rarity)" />
            <div class="aug-info">
              <div class="aug-name">{{ augment(g.key)?.name ?? `Aumento #${g.key}` }}</div>
              <div class="muted small">{{ times(g.totals.games) }} · score {{ decimal(g.totals.avgScore) }}</div>
              <div class="wr-line">
                <div class="wr-bar"><span :style="{ width: percent(g.totals.winRate) }"></span></div>
                <b :class="g.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ percent(g.totals.winRate, 0) }}</b>
              </div>
            </div>
            <button
              v-if="bestChampion(g)"
              class="champ-chip"
              :title="`Mejor con ${champion(bestChampion(g).key)?.name}: ${percent(bestChampion(g).totals.winRate, 0)}`"
              @click="emit('champion', bestChampion(g).key)"
            >
              <GameIcon :path="champion(bestChampion(g).key)?.icon" :size="26" round />
            </button>
          </div>
        </div>
      </section>

      <aside class="card combos">
        <h3>Mejores parejas de aumentos</h3>
        <p v-if="!pairs.length" class="faint small">Aparecen cuando repites dos aumentos juntos 2 veces o más.</p>
        <div v-for="p in pairs" :key="p.key" class="combo">
          <div class="combo-icons">
            <GameIcon
              v-for="id in p.key.split('-').map(Number)"
              :key="id"
              :path="augment(id)?.icon"
              :size="30"
              round
              :title="augment(id)?.name"
              :extra-class="rarityClass(augment(id)?.rarity)"
            />
          </div>
          <div class="combo-info">
            <div class="small ellipsis">{{ p.key.split('-').map((id) => augment(Number(id))?.name ?? id).join(' + ') }}</div>
            <div class="faint small">{{ p.totals.games }} partidas</div>
          </div>
          <b :class="p.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ percent(p.totals.winRate, 0) }}</b>
        </div>
        <p class="faint small foot">El icono de campeón en cada aumento es con quién mejor te ha ido con él.</p>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.summary {
  display: grid;
  grid-template-columns: repeat(3, 160px) 1fr;
  gap: 12px;
  margin-bottom: 16px;
}

.rarity {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 12px 14px;
  cursor: pointer;
  text-align: left;
}

.rarity.active {
  box-shadow: var(--glow-gold);
}

.rarity b {
  font-size: 22px;
}

.r-name {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.rarity.rarity-prismatic .r-name {
  color: #c58cff;
}

.rarity.rarity-gold .r-name {
  color: var(--gold);
}

.rarity.rarity-silver .r-name {
  color: #aab4c3;
}

.tags {
  padding: 12px 14px;
}

.section-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
  margin-bottom: 8px;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--card-2);
  border: 1px solid var(--border);
  font-size: 12px;
}

.layout {
  display: grid;
  grid-template-columns: 1fr 330px;
  gap: 14px;
  align-items: start;
}

.list-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
  gap: 10px;
}

.controls {
  display: flex;
  gap: 8px;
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
  background: rgb(155 107 255 / 22%);
  color: #fff;
  box-shadow: inset 0 0 0 1px rgb(155 107 255 / 50%);
}

.aug-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(270px, 1fr));
  gap: 10px;
}

.aug {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px;
}

.aug-info {
  flex: 1;
  min-width: 0;
}

.aug-name {
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wr-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
}

.wr-line .wr-bar {
  flex: 1;
}

.champ-chip {
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  align-self: flex-start;
}

.small {
  font-size: 11px;
}

.empty-small {
  padding: 20px;
  text-align: center;
}

.combos {
  padding: 16px;
  position: sticky;
  top: 0;
}

h3 {
  margin: 0 0 12px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--gold-2);
}

.combo {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid rgb(255 255 255 / 4%);
}

.combo-icons {
  display: flex;
}

.combo-icons :deep(.game-icon + .game-icon) {
  margin-left: -8px;
}

.combo-info {
  flex: 1;
  min-width: 0;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.foot {
  margin-top: 12px;
}
</style>
