<script setup lang="ts">
import { computed, ref } from 'vue';
import GameIcon from '../components/GameIcon.vue';
import ModeChips from '../components/ModeChips.vue';
import StatRing from '../components/StatRing.vue';
import { profileIconPath } from '../lib/api';
import { categoryLabel, decimal, percent, timeAgo } from '../lib/format';
import { byModeAndPatch, champion } from '../lib/store';
import { counted, friends, topKey, totals, type Friend } from '../lib/stats';

const minGames = ref(2);

const list = computed(() => friends(byModeAndPatch.value, minGames.value));

const split = computed(() => {
  const ids = new Set(list.value.map((f) => f.puuid));
  const games = counted(byModeAndPatch.value);
  return {
    with: totals(games.filter((m) => m.teammates.some((t) => ids.has(t.puuid)))),
    without: totals(games.filter((m) => !m.teammates.some((t) => ids.has(t.puuid)))),
  };
});

const highlights = computed(() => {
  const eligible = list.value.filter((f) => f.games >= 3);
  const best = (f: (x: Friend) => number) =>
    eligible.reduce<Friend | null>((acc, x) => (!acc || f(x) > f(acc) ? x : acc), null);
  return [
    { label: 'Dúo más fuerte', friend: best((f) => f.winRate), value: (f: Friend) => `${percent(f.winRate, 0)} WR` },
    { label: 'Más partidas juntos', friend: best((f) => f.games), value: (f: Friend) => `${f.games} partidas` },
    { label: 'El que más carga', friend: best((f) => f.theirScore), value: (f: Friend) => `${decimal(f.theirScore)} score` },
    { label: 'Mejor KDA contigo', friend: best((f) => f.theirKda), value: (f: Friend) => `${decimal(f.theirKda, 2)} KDA` },
  ];
});
</script>

<template>
  <div>
    <ModeChips />

    <div class="toolbar">
      <h2>Tu squad</h2>
      <select v-model.number="minGames" class="select">
        <option :value="2">Mín. 2 partidas juntos</option>
        <option :value="3">Mín. 3</option>
        <option :value="5">Mín. 5</option>
        <option :value="10">Mín. 10</option>
      </select>
    </div>

    <div class="compare">
      <div class="card versus">
        <div>
          <div class="section-label">Con tu squad</div>
          <div class="big" :class="!split.with.games ? 'faint' : split.with.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ split.with.games ? percent(split.with.winRate) : '—' }}</div>
          <div class="faint small">{{ split.with.wins }}V {{ split.with.losses }}D · {{ decimal(split.with.avgScore) }} score</div>
        </div>
        <div class="vs">VS</div>
        <div class="right">
          <div class="section-label">Sin squad</div>
          <div class="big" :class="!split.without.games ? 'faint' : split.without.winRate >= 0.5 ? 'win-text' : 'loss-text'">{{ split.without.games ? percent(split.without.winRate) : '—' }}</div>
          <div class="faint small">{{ split.without.wins }}V {{ split.without.losses }}D · {{ decimal(split.without.avgScore) }} score</div>
        </div>
      </div>
      <div v-for="h in highlights" :key="h.label" class="card highlight">
        <div class="section-label">{{ h.label }}</div>
        <template v-if="h.friend">
          <div class="hl-who">
            <GameIcon :path="profileIconPath(h.friend.profileIcon)" :size="30" round />
            <strong class="ellipsis">{{ h.friend.gameName }}</strong>
          </div>
          <div class="gold-text small">{{ h.value(h.friend) }}</div>
        </template>
        <div v-else class="faint small">Necesitas 3+ partidas con alguien.</div>
      </div>
    </div>

    <div v-if="!list.length" class="card empty">
      <strong>Todavía no hay squad</strong>
      Aquí aparecen los jugadores que estuvieron en tu equipo en {{ minGames }} partidas o más.
    </div>

    <div class="grid">
      <article v-for="f in list" :key="f.puuid" class="friend card">
        <div class="f-top">
          <GameIcon :path="profileIconPath(f.profileIcon)" :size="52" round />
          <div class="f-name">
            <strong>{{ f.gameName }}</strong><span class="faint">#{{ f.tagLine }}</span>
            <div class="muted small">{{ f.games }} juntos · {{ timeAgo(f.lastPlayed) }}</div>
          </div>
          <StatRing :value="f.winRate" :size="56" :stroke="5" :color="f.winRate >= 0.5 ? 'var(--green)' : 'var(--red)'" track="var(--card-2)">
            <div>
              <strong class="small">{{ percent(f.winRate, 0) }}</strong>
              <div class="tiny faint">{{ f.wins }}-{{ f.games - f.wins }}</div>
            </div>
          </StatRing>
        </div>

        <div class="duel">
          <div>
            <span class="faint tiny">TU SCORE</span>
            <b :class="f.myScore >= f.theirScore ? 'gold-text' : ''">{{ decimal(f.myScore) }}</b>
          </div>
          <div class="duel-bar">
            <span class="mine" :style="{ width: `${(f.myScore / Math.max(0.1, f.myScore + f.theirScore)) * 100}%` }"></span>
          </div>
          <div class="right">
            <span class="faint tiny">SU SCORE</span>
            <b :class="f.theirScore > f.myScore ? 'gold-text' : ''">{{ decimal(f.theirScore) }}</b>
          </div>
        </div>

        <div class="modes">
          <span v-for="(c, id) in f.categories" :key="id" class="pill queue" :title="`${c.wins}V ${c.games - c.wins}D`">
            {{ categoryLabel(String(id)) }} · {{ percent(c.wins / c.games, 0) }}
          </span>
        </div>

        <div class="f-foot">
          <div v-if="topKey(f.champions)" class="main-champ">
            <GameIcon :path="champion(topKey(f.champions)!)?.icon" :size="22" round />
            <span class="muted small">Su main: {{ champion(topKey(f.champions)!)?.name }}</span>
          </div>
          <span v-if="f.vsGames" class="vs-record small">
            En contra: <b :class="f.vsWins * 2 >= f.vsGames ? 'win-text' : 'loss-text'">{{ f.vsWins }}-{{ f.vsGames - f.vsWins }}</b>
          </span>
        </div>
      </article>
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
}

.compare {
  display: grid;
  grid-template-columns: 1.6fr repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 18px;
}

.versus {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  background:
    linear-gradient(90deg, rgb(62 229 155 / 10%), transparent 45%, transparent 55%, rgb(155 107 255 / 10%)),
    linear-gradient(160deg, var(--card-2), var(--card));
}

.vs {
  font-family: Georgia, serif;
  font-weight: 800;
  font-size: 18px;
  color: var(--gold);
}

.right {
  text-align: right;
}

.section-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--muted);
  margin-bottom: 6px;
}

.big {
  font-size: 26px;
  font-weight: 800;
}

.highlight {
  padding: 12px 14px;
}

.hl-who {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
  min-width: 0;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.small {
  font-size: 11px;
}

.tiny {
  font-size: 9px;
  letter-spacing: 0.06em;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 12px;
}

.friend {
  padding: 14px 16px;
}

.f-top {
  display: flex;
  align-items: center;
  gap: 12px;
}

.f-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.duel {
  display: grid;
  grid-template-columns: 60px 1fr 60px;
  align-items: center;
  gap: 10px;
  margin: 14px 0 10px;
}

.duel > div {
  display: flex;
  flex-direction: column;
}

.duel .right {
  align-items: flex-end;
}

.duel b {
  font-size: 16px;
}

.duel-bar {
  height: 8px;
  border-radius: 4px;
  background: var(--purple);
  overflow: hidden;
}

.duel-bar .mine {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--gold-3), var(--gold));
}

.modes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.f-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

.main-champ {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
