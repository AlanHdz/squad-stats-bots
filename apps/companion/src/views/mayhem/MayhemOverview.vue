<script setup lang="ts">
import { computed, ref } from 'vue';
import GameIcon from '../../components/GameIcon.vue';
import MatchRowItem from '../../components/MatchRow.vue';
import StatRing from '../../components/StatRing.vue';
import TrendLine from '../../components/TrendLine.vue';
import type { MatchRow } from '../../lib/api';
import { compact, decimal, hours, percent, rarityClass, rarityLabel, streakLabel, tagLabel, times } from '../../lib/format';
import { augment, champion } from '../../lib/store';
import {
  best,
  byAugment,
  byChampion,
  byRarity,
  byTag,
  championAugment,
  counted,
  prismaticSplit,
  streaks,
  topBy,
  totals,
  type Group,
} from '../../lib/stats';

const props = defineProps<{ rows: MatchRow[] }>();
const emit = defineEmits<{ champion: [id: number]; seeMatches: [] }>();

const t = computed(() => totals(props.rows));
const s = computed(() => streaks(props.rows));
const recent = computed(() => counted(props.rows).slice(0, 20).reverse());
const champs = computed(() => byChampion(props.rows));
const augs = computed(() => byAugment(props.rows));
const openKey = ref<string | null>(null);

function firstAvailable<K>(groups: Group<K>[], f: (g: Group<K>) => number, lowest = false) {
  for (const min of [3, 2]) {
    const found = best(groups, min, f, lowest);
    if (found) return found;
  }
  return null;
}

const bestAug = computed(() => firstAvailable(augs.value, (g) => g.totals.winRate));
const worstAug = computed(() => {
  const found = firstAvailable(augs.value, (g) => g.totals.winRate, true);
  return found && found.key !== bestAug.value?.key ? found : null;
});
const favoriteAug = computed(() => augs.value[0] ?? null);
const bestChamp = computed(() => firstAvailable(champs.value, (g) => g.totals.winRate));
const bestCombo = computed(() => championAugment(props.rows, 2)[0] ?? null);
const prism = computed(() => prismaticSplit(props.rows));
const tags = computed(() => byTag(props.rows));
const bestTag = computed(() => tags.value.filter((x) => x.picks >= 3).sort((a, b) => b.winRate - a.winRate)[0] ?? null);
const rarities = computed(() => byRarity(props.rows));
const bestRarity = computed(() => [...rarities.value].filter((r) => r.picks).sort((a, b) => b.winRate - a.winRate)[0] ?? null);
const augsPerGame = computed(() => (t.value.games ? augs.value.reduce((acc, g) => acc + g.totals.games, 0) / t.value.games : 0));

function comboIds(key: string) {
  const [c, a] = key.split('-').map(Number);
  return { champion: c, augment: a };
}

const topChamps = computed(() => topBy(champs.value, 6, (g) => g.totals.games));
const topAugs = computed(() => topBy(augs.value, 6, (g) => g.totals.games));
const latest = computed(() => props.rows.slice(0, 5));
</script>

<template>
  <div class="overview">
    <section class="hero card">
      <StatRing :value="t.winRate" :size="132" :stroke="11" color="var(--purple)">
        <div>
          <div class="wr">{{ percent(t.winRate, 1) }}</div>
          <div class="small"><span class="win-text">{{ t.wins }}V</span> · <span class="loss-text">{{ t.losses }}D</span></div>
        </div>
      </StatRing>
      <div class="hero-stats">
        <div><b>{{ t.games }}</b><span>partidas</span></div>
        <div><b>{{ hours(t.timePlayed) }}</b><span>jugadas</span></div>
        <div><b>{{ decimal(t.kda, 2) }}</b><span>KDA</span></div>
        <div><b>{{ decimal(t.avgScore) }}</b><span>score</span></div>
        <div><b>{{ compact(t.damagePerMin) }}</b><span>daño/min</span></div>
        <div><b>{{ percent(t.killParticipation, 0) }}</b><span>KP</span></div>
        <div><b class="gold-text">{{ t.mvp }}</b><span>MVP</span></div>
        <div><b>{{ t.multikills }}</b><span>multikills · {{ t.pentas }} pentas</span></div>
      </div>
      <div class="trend">
        <div class="section-label">
          Score · últimas {{ recent.length }}
          <span v-if="t.games" class="streak" :class="s.currentWin ? 'up' : 'down'">
            {{ streakLabel(s.current, s.currentWin) }}
          </span>
        </div>
        <TrendLine
          v-if="recent.length"
          :points="recent.map((r) => ({ value: r.me.score, good: r.me.win, label: `${champion(r.me.championId)?.name ?? ''} · ${decimal(r.me.score)}` }))"
          :min="0"
          :max="10"
          :height="92"
          color="var(--purple)"
        />
      </div>
    </section>

    <section class="insights">
      <div class="insight card">
        <div class="section-label">El aumento que más te hace ganar</div>
        <template v-if="bestAug">
          <div class="who">
            <GameIcon :path="augment(bestAug.key)?.icon" :size="42" round :extra-class="rarityClass(augment(bestAug.key)?.rarity)" />
            <div>
              <strong>{{ augment(bestAug.key)?.name }}</strong>
              <div class="win-text big">{{ percent(bestAug.totals.winRate, 0) }}</div>
            </div>
          </div>
          <div class="faint small">{{ bestAug.totals.wins }}V {{ bestAug.totals.losses }}D en {{ times(bestAug.totals.games) }}</div>
        </template>
        <div v-else class="faint small">Necesitas repetir un aumento al menos 2 veces.</div>
      </div>

      <div class="insight card">
        <div class="section-label">Tu aumento trampa</div>
        <template v-if="worstAug">
          <div class="who">
            <GameIcon :path="augment(worstAug.key)?.icon" :size="42" round :extra-class="rarityClass(augment(worstAug.key)?.rarity)" />
            <div>
              <strong>{{ augment(worstAug.key)?.name }}</strong>
              <div class="loss-text big">{{ percent(worstAug.totals.winRate, 0) }}</div>
            </div>
          </div>
          <div class="faint small">Mejor piénsalo dos veces · {{ times(worstAug.totals.games) }}</div>
        </template>
        <div v-else class="faint small">Todavía no hay uno que te haga perder seguido.</div>
      </div>

      <button class="insight card clickable" :disabled="!bestChamp" @click="bestChamp && emit('champion', bestChamp.key)">
        <div class="section-label">Tu mejor campeón</div>
        <template v-if="bestChamp">
          <div class="who">
            <GameIcon :path="champion(bestChamp.key)?.icon" :size="42" />
            <div>
              <strong>{{ champion(bestChamp.key)?.name }}</strong>
              <div class="win-text big">{{ percent(bestChamp.totals.winRate, 0) }}</div>
            </div>
          </div>
          <div class="faint small">{{ bestChamp.totals.games }} partidas · {{ decimal(bestChamp.totals.kda, 2) }} KDA</div>
        </template>
        <div v-else class="faint small">Juega 2+ veces con un campeón.</div>
      </button>

      <button class="insight card clickable" :disabled="!bestCombo" @click="bestCombo && emit('champion', comboIds(bestCombo.key).champion)">
        <div class="section-label">Combo ganador</div>
        <template v-if="bestCombo">
          <div class="who">
            <GameIcon :path="champion(comboIds(bestCombo.key).champion)?.icon" :size="42" />
            <span class="plus">+</span>
            <GameIcon
              :path="augment(comboIds(bestCombo.key).augment)?.icon"
              :size="36"
              round
              :extra-class="rarityClass(augment(comboIds(bestCombo.key).augment)?.rarity)"
            />
            <div class="win-text big">{{ percent(bestCombo.totals.winRate, 0) }}</div>
          </div>
          <div class="faint small ellipsis">
            {{ champion(comboIds(bestCombo.key).champion)?.name }} con {{ augment(comboIds(bestCombo.key).augment)?.name }} · {{ times(bestCombo.totals.games) }}
          </div>
        </template>
        <div v-else class="faint small">Aparece cuando repites un aumento con el mismo campeón.</div>
      </button>

      <div class="insight card">
        <div class="section-label">¿Vale la pena un prismático?</div>
        <div class="versus">
          <div>
            <span class="faint small">Con prismático</span>
            <b :class="prism.with.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ prism.with.games ? percent(prism.with.winRate, 0) : '—' }}</b>
            <span class="faint small">{{ prism.with.games }} partidas</span>
          </div>
          <div>
            <span class="faint small">Sin prismático</span>
            <b :class="prism.without.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ prism.without.games ? percent(prism.without.winRate, 0) : '—' }}</b>
            <span class="faint small">{{ prism.without.games }} partidas</span>
          </div>
        </div>
      </div>

      <div class="insight card">
        <div class="section-label">Tu aumento favorito</div>
        <template v-if="favoriteAug">
          <div class="who">
            <GameIcon :path="augment(favoriteAug.key)?.icon" :size="42" round :extra-class="rarityClass(augment(favoriteAug.key)?.rarity)" />
            <div>
              <strong>{{ augment(favoriteAug.key)?.name }}</strong>
              <div class="big">{{ times(favoriteAug.totals.games) }}</div>
            </div>
          </div>
          <div class="faint small">{{ percent(favoriteAug.totals.winRate, 0) }} WR · {{ decimal(augsPerGame, 1) }} aumentos por partida</div>
        </template>
      </div>

      <div class="insight card">
        <div class="section-label">El tipo que más te funciona</div>
        <template v-if="bestTag">
          <div class="big">{{ tagLabel(bestTag.tag) }}</div>
          <div class="win-text">{{ percent(bestTag.winRate, 0) }} WR</div>
          <div class="faint small">{{ bestTag.picks }} aumentos de este tipo</div>
        </template>
        <div v-else class="faint small">Necesitas más partidas.</div>
      </div>

      <div class="insight card">
        <div class="section-label">Rareza con más victorias</div>
        <template v-if="bestRarity">
          <div class="big" :class="rarityClass(bestRarity.rarity) + '-text'">{{ rarityLabel(bestRarity.rarity) }}</div>
          <div class="win-text">{{ percent(bestRarity.winRate, 0) }} WR</div>
          <div class="faint small">
            <span v-for="r in rarities" :key="r.rarity">{{ rarityLabel(r.rarity) }} {{ percent(r.winRate, 0) }} · </span>
          </div>
        </template>
      </div>
    </section>

    <div class="split">
      <section class="card block">
        <h3>Campeones más jugados</h3>
        <button v-for="g in topChamps" :key="g.key" class="line" @click="emit('champion', g.key)">
          <GameIcon :path="champion(g.key)?.icon" :size="30" />
          <span class="name">{{ champion(g.key)?.name }}</span>
          <span class="muted small">{{ g.totals.games }}</span>
          <div class="wr-bar"><span :style="{ width: percent(g.totals.winRate) }"></span></div>
          <b :class="g.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ percent(g.totals.winRate, 0) }}</b>
        </button>
      </section>
      <section class="card block">
        <h3>Aumentos más elegidos</h3>
        <div v-for="g in topAugs" :key="g.key" class="line">
          <GameIcon :path="augment(g.key)?.icon" :size="30" round :extra-class="rarityClass(augment(g.key)?.rarity)" />
          <span class="name">{{ augment(g.key)?.name }}</span>
          <span class="muted small">{{ g.totals.games }}</span>
          <div class="wr-bar"><span :style="{ width: percent(g.totals.winRate) }"></span></div>
          <b :class="g.totals.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ percent(g.totals.winRate, 0) }}</b>
        </div>
      </section>
    </div>

    <section class="latest">
      <div class="latest-head">
        <h3>Últimas partidas</h3>
        <button class="btn small" @click="emit('seeMatches')">Ver todas →</button>
      </div>
      <div class="list">
        <MatchRowItem
          v-for="m in latest"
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
.hero {
  display: grid;
  grid-template-columns: auto minmax(0, 1.2fr) minmax(0, 1fr);
  align-items: center;
  gap: 28px;
  padding: 20px 24px;
  margin-bottom: 14px;
}

.wr {
  font-size: 24px;
  font-weight: 800;
}

.small {
  font-size: 11px;
}

.hero-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px 10px;
}

.hero-stats div {
  display: flex;
  flex-direction: column;
}

.hero-stats b {
  font-size: 19px;
}

.hero-stats span {
  font-size: 10px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.section-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.streak {
  padding: 2px 8px;
  border-radius: 999px;
  text-transform: none;
  letter-spacing: 0;
  font-weight: 700;
}

.streak.up {
  background: rgb(62 229 155 / 14%);
  color: var(--green);
}

.streak.down {
  background: rgb(255 95 122 / 14%);
  color: var(--red);
}

.insights {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 14px;
}

.insight {
  padding: 14px 16px;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.insight.clickable {
  cursor: pointer;
}

.insight.clickable:hover:not(:disabled) {
  border-color: var(--purple);
}

.who {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.plus {
  color: var(--faint);
  font-weight: 800;
}

.big {
  font-size: 20px;
  font-weight: 800;
}

.rarity-prismatic-text {
  color: #c58cff;
}

.rarity-gold-text {
  color: var(--gold);
}

.rarity-silver-text {
  color: #aab4c3;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.versus {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.versus div {
  display: flex;
  flex-direction: column;
}

.versus b {
  font-size: 22px;
}

.split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-bottom: 18px;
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

.line {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) 30px 110px 40px;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  text-align: left;
}

button.line {
  cursor: pointer;
}

button.line:hover {
  background: var(--card-2);
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.latest-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.latest-head h3 {
  margin: 0;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
