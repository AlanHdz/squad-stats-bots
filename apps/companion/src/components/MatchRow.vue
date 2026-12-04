<script setup lang="ts">
import { computed } from 'vue';
import type { Mate, MatchRow } from '../lib/api';
import { categoryLabel, decimal, duration, kdaRatio, rarityClass, timeAgo } from '../lib/format';
import { augment, champion, item, perk, perkStyle, pickedAugments, spell, store } from '../lib/store';
import GameIcon from './GameIcon.vue';
import MatchDetail from './match/MatchDetail.vue';

const props = defineProps<{ match: MatchRow; open: boolean }>();
const emit = defineEmits<{ toggle: [] }>();

const me = computed(() => props.match.me);
const result = computed(() => (props.match.remake ? 'remake' : me.value.win ? 'win' : 'loss'));
const resultLabel = computed(() => ({ remake: 'Remake', win: 'Victoria', loss: 'Derrota' })[result.value]);
const kda = computed(() => kdaRatio(me.value.kills, me.value.deaths, me.value.assists));
const minutes = computed(() => props.match.durationSec / 60);

const allies = computed<Mate[]>(() => [
  { ...me.value, puuid: me.value.puuid } as Mate,
  ...props.match.teammates,
]);
const enemies = computed(() => props.match.opponents);
</script>

<template>
  <div class="match-row" :class="[result, { open }]">
    <div class="row" @click="emit('toggle')">
      <div class="meta">
        <span class="queue">{{ categoryLabel(match.category) }}</span>
        <span class="faint small">{{ timeAgo(match.createdAt) }}</span>
        <span class="result">{{ resultLabel }}</span>
        <span class="muted small">{{ duration(match.durationSec) }}</span>
      </div>

      <div class="loadout">
        <div class="portrait">
          <GameIcon :path="champion(me.championId)?.icon" :size="52" :title="champion(me.championId)?.name" />
          <span class="level">{{ me.champLevel }}</span>
        </div>
        <div class="stack">
          <GameIcon v-for="s in me.spells" :key="s" :path="spell(s)?.icon" :size="24" :title="spell(s)?.name" />
        </div>
        <div v-if="me.perks.length" class="stack">
          <GameIcon :path="perk(me.perks[0])?.icon" :size="24" round :title="perk(me.perks[0])?.name" extra-class="keystone" />
          <GameIcon :path="perkStyle(me.subStyle)?.icon" :size="24" round :title="perkStyle(me.subStyle)?.name" />
        </div>
      </div>

      <div class="numbers">
        <div class="kda-line">
          {{ me.kills }} <span class="sep">/</span> <span class="loss-text">{{ me.deaths }}</span> <span class="sep">/</span> {{ me.assists }}
        </div>
        <div :class="kda >= 4 ? 'gold-text' : kda >= 2.5 ? 'cyan-text' : 'muted'" class="small strong">{{ decimal(kda, 2) }} KDA</div>
        <div class="faint small">{{ me.cs }} CS ({{ decimal(me.cs / Math.max(1, minutes), 1) }}) · {{ Math.round(me.killParticipation * 100) }}% KP</div>
      </div>

      <div class="gear">
        <div class="items">
          <GameIcon v-for="(id, i) in me.items.slice(0, 6)" :key="i" :path="id ? item(id)?.icon : null" :size="26" :title="id ? item(id)?.name : ''" />
        </div>
        <GameIcon :path="me.items[6] ? item(me.items[6])?.icon : null" :size="26" round :title="me.items[6] ? item(me.items[6])?.name : ''" />
        <div v-if="pickedAugments(me.augments).length" class="augs">
          <GameIcon
            v-for="a in pickedAugments(me.augments)"
            :key="a"
            :path="augment(a)?.icon"
            :size="22"
            round
            :title="augment(a)?.name"
            :extra-class="rarityClass(augment(a)?.rarity)"
          />
        </div>
      </div>

      <div class="badges">
        <span v-if="me.badge" class="pill" :class="me.badge.toLowerCase()">{{ me.badge }}</span>
        <span class="score" :title="'Score'">{{ decimal(me.score) }}</span>
      </div>

      <div class="teams">
        <div class="team">
          <div v-for="p in allies" :key="p.puuid + p.championId" class="player" :class="{ me: p.puuid === store.puuid }">
            <GameIcon :path="champion(p.championId)?.icon" :size="16" />
            <span class="ellipsis">{{ p.gameName || 'Jugador' }}</span>
          </div>
        </div>
        <div class="team">
          <div v-for="p in enemies" :key="p.puuid + p.championId" class="player">
            <GameIcon :path="champion(p.championId)?.icon" :size="16" />
            <span class="ellipsis">{{ p.gameName || 'Jugador' }}</span>
          </div>
        </div>
      </div>

      <button class="expand" :title="open ? 'Cerrar detalle' : 'Ver detalle'">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
          <path :d="open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'" />
        </svg>
      </button>
    </div>

    <MatchDetail v-if="open" :match-key="match.key" />
  </div>
</template>

<style scoped>
.match-row {
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--card);
  overflow: hidden;
  content-visibility: auto;
  contain-intrinsic-size: auto 104px;
}

.match-row.win {
  background: linear-gradient(90deg, rgb(62 229 155 / 8%), var(--card) 35%);
  box-shadow: inset 4px 0 0 var(--green);
}

.match-row.loss {
  background: linear-gradient(90deg, rgb(255 95 122 / 8%), var(--card) 35%);
  box-shadow: inset 4px 0 0 var(--red);
}

.match-row.remake {
  box-shadow: inset 4px 0 0 var(--remake);
}

.match-row.open {
  border-color: var(--border-2);
  contain-intrinsic-size: none;
  content-visibility: visible;
}

.row {
  display: grid;
  grid-template-columns: 104px 150px 140px minmax(220px, 1fr) 54px 300px 34px;
  align-items: center;
  gap: 16px;
  padding: 12px 14px 12px 20px;
  cursor: pointer;
}

.row:hover {
  background: rgb(255 255 255 / 2%);
}

.meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.queue {
  font-weight: 700;
  font-size: 12px;
}

.result {
  margin-top: 6px;
  font-weight: 800;
  text-transform: uppercase;
  font-size: 12px;
  letter-spacing: 0.05em;
}

.win .result {
  color: var(--green);
}

.loss .result {
  color: var(--red);
}

.remake .result {
  color: var(--remake);
}

.small {
  font-size: 11px;
}

.strong {
  font-weight: 700;
}

.loadout {
  display: flex;
  gap: 4px;
  align-items: center;
}

.portrait {
  position: relative;
  margin-right: 4px;
}

.portrait :deep(.game-icon) {
  border-radius: 12px;
}

.level {
  position: absolute;
  left: -4px;
  bottom: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 9px;
  background: var(--bg);
  border: 1px solid var(--border-2);
  font-size: 10px;
  display: grid;
  place-items: center;
}

.stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.stack :deep(.keystone) {
  background: #000;
}

.kda-line {
  font-size: 16px;
  font-weight: 700;
}

.sep {
  color: var(--faint);
}

.cyan-text {
  color: var(--cyan);
}

.gear {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.items {
  display: grid;
  grid-template-columns: repeat(3, 26px);
  gap: 3px;
}

.augs {
  display: grid;
  grid-template-columns: repeat(3, 22px);
  gap: 3px;
  margin-left: 8px;
  padding-left: 10px;
  border-left: 1px solid var(--border);
}

.badges {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.score {
  font-weight: 800;
  color: var(--gold-2);
}

.teams {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.team {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.player {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--muted);
  min-width: 0;
}

.player.me {
  color: var(--gold-2);
  font-weight: 700;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.expand {
  width: 30px;
  height: 64px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--card-2);
  color: var(--muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.open .expand,
.row:hover .expand {
  color: var(--gold-2);
  border-color: rgb(242 194 79 / 45%);
}
</style>
