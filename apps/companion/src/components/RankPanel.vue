<script setup lang="ts">
import { computed } from 'vue';
import type { RankSnapshot } from '../lib/api';
import { percent, queueTypeLabel, shortDate, tierColor, tierLabel } from '../lib/format';
import { store } from '../lib/store';
import TrendLine from './TrendLine.vue';

const TIER_ORDER = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
const DIVISION_ORDER = ['IV', 'III', 'II', 'I'];

function ladder(s: RankSnapshot): number {
  const tier = Math.max(0, TIER_ORDER.indexOf(s.tier));
  const division = tier >= 7 ? 0 : Math.max(0, DIVISION_ORDER.indexOf(s.division));
  return tier * 400 + division * 100 + s.leaguePoints;
}

const queues = computed(() =>
  ['RANKED_SOLO_5x5', 'RANKED_FLEX_SR'].map((queueType) => {
    const history = store.ranked.filter((r) => r.queueType === queueType);
    const current = history[history.length - 1] ?? null;
    const first = history[0] ?? null;
    const delta = current && first ? ladder(current) - ladder(first) : 0;
    return { queueType, history, current, first, delta };
  }),
);
</script>

<template>
  <div class="ranks">
    <div v-for="q in queues" :key="q.queueType" class="rank card">
      <div class="label">{{ queueTypeLabel(q.queueType) }}</div>
      <template v-if="q.current">
        <div class="tier" :style="{ color: tierColor(q.current.tier) }">
          <span class="gem" :style="{ background: tierColor(q.current.tier) }"></span>
          {{ tierLabel(q.current.tier, q.current.division) }}
        </div>
        <div class="lp-line">
          <div class="lp-bar"><span :style="{ width: `${Math.min(100, q.current.leaguePoints)}%`, background: tierColor(q.current.tier) }"></span></div>
          <strong>{{ q.current.leaguePoints }} LP</strong>
        </div>
        <div class="muted small">
          {{ q.current.wins }}V {{ q.current.losses }}D ·
          {{ percent(q.current.wins / Math.max(1, q.current.wins + q.current.losses), 0) }}
          <span v-if="q.history.length > 1" :class="q.delta >= 0 ? 'win-text' : 'loss-text'">
            · {{ q.delta >= 0 ? '+' : '' }}{{ q.delta }} LP desde {{ shortDate(q.first!.takenMs) }}
          </span>
        </div>
        <TrendLine
          v-if="q.history.length > 1"
          :points="q.history.map((h) => ({ value: ladder(h), label: `${tierLabel(h.tier, h.division)} ${h.leaguePoints} LP` }))"
          :height="46"
          :color="tierColor(q.current.tier)"
        />
        <div v-else class="faint small hint">La gráfica de LP aparece después de tu próxima ranked.</div>
      </template>
      <div v-else class="faint small unranked">Sin clasificar</div>
    </div>
  </div>
</template>

<style scoped>
.ranks {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.rank {
  padding: 14px 16px;
  min-height: 150px;
}

.label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--muted);
}

.tier {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 19px;
  font-weight: 800;
  margin: 8px 0;
}

.gem {
  width: 14px;
  height: 14px;
  transform: rotate(45deg);
  border-radius: 3px;
  box-shadow: 0 0 10px currentColor;
}

.lp-line {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}

.lp-bar {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: var(--bg);
  overflow: hidden;
}

.lp-bar span {
  display: block;
  height: 100%;
}

.small {
  font-size: 11px;
}

.hint {
  margin-top: 14px;
}

.unranked {
  margin-top: 16px;
}
</style>
