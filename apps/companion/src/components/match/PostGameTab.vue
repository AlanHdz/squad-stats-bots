<script setup lang="ts">
import { computed } from 'vue';
import type { GameView, PlayerLine } from '../../lib/api';
import { compact, decimal, kdaRatio, rarityClass } from '../../lib/format';
import { augment, champion, item, perk, perkStyle, pickedAugments, spell, store } from '../../lib/store';
import { friends } from '../../lib/stats';
import GameIcon from '../GameIcon.vue';
import { teamsOf } from './teams';

const props = defineProps<{ game: GameView }>();

const teams = computed(() => teamsOf(props.game));
const maxDamage = computed(() => Math.max(1, ...props.game.players.map((p) => p.damage)));
const friendIds = computed(() => new Set(friends(store.matches).map((f) => f.puuid)));
const hasAugments = computed(() => props.game.players.some((p) => p.augments.length));
const minutes = computed(() => Math.max(1, props.game.durationSec / 60));

function rowClass(p: PlayerLine) {
  if (p.puuid === store.puuid) return 'me';
  if (friendIds.value.has(p.puuid)) return 'friend';
  return '';
}
</script>

<template>
  <div class="post">
    <section v-for="team in teams" :key="team.id" class="team" :class="team.win ? 'win' : 'loss'">
      <div class="head">
        <div class="title">
          <strong>{{ team.win ? 'Victoria' : 'Derrota' }}</strong>
          <span class="muted">({{ team.name }})</span>
        </div>
        <span>Score</span>
        <span>KDA</span>
        <span>Daño</span>
        <span>Oro</span>
        <span>CS</span>
        <span>Visión</span>
        <span>{{ hasAugments ? 'Ítems y aumentos' : 'Ítems' }}</span>
      </div>

      <div v-for="p in team.players" :key="p.participantId" class="player" :class="rowClass(p)">
        <div class="who">
          <div class="portrait">
            <GameIcon :path="champion(p.championId)?.icon" :size="38" :title="champion(p.championId)?.name" />
            <span class="level">{{ p.champLevel }}</span>
          </div>
          <div class="mini">
            <GameIcon v-for="s in p.spells" :key="s" :path="spell(s)?.icon" :size="18" :title="spell(s)?.name" />
          </div>
          <div v-if="p.perks.length" class="mini">
            <GameIcon :path="perk(p.perks[0])?.icon" :size="18" round :title="perk(p.perks[0])?.name" />
            <GameIcon :path="perkStyle(p.subStyle)?.icon" :size="18" round :title="perkStyle(p.subStyle)?.name" />
          </div>
          <div class="name">
            <strong class="ellipsis">{{ p.gameName || 'Jugador' }}</strong>
            <span class="faint small ellipsis">{{ champion(p.championId)?.name }}</span>
          </div>
        </div>
        <div class="center">
          <strong :class="p.badge === 'MVP' ? 'gold-text' : p.badge === 'ACE' ? 'purple' : ''">{{ decimal(p.score) }}</strong>
          <span v-if="p.badge" class="pill" :class="p.badge.toLowerCase()">{{ p.badge }}</span>
        </div>
        <div class="center">
          <span>{{ p.kills }} / <span class="loss-text">{{ p.deaths }}</span> / {{ p.assists }}</span>
          <span class="small" :class="kdaRatio(p.kills, p.deaths, p.assists) >= 4 ? 'gold-text' : 'cyan'">
            {{ decimal(kdaRatio(p.kills, p.deaths, p.assists), 2) }} KDA
          </span>
        </div>
        <div class="dmg">
          <span>{{ compact(p.damage) }}</span>
          <div class="track"><div class="fill" :style="{ width: `${(p.damage / maxDamage) * 100}%` }"></div></div>
        </div>
        <div class="center">{{ compact(p.gold) }}</div>
        <div class="center">
          <span>{{ p.cs }}</span>
          <span class="faint small">{{ decimal(p.cs / minutes, 1) }}/min</span>
        </div>
        <div class="center">{{ p.vision }}</div>
        <div class="gear">
          <div class="items">
            <GameIcon v-for="(id, i) in p.items" :key="i" :path="id ? item(id)?.icon : null" :size="22" :title="id ? item(id)?.name : ''" />
          </div>
          <div v-if="pickedAugments(p.augments).length" class="items augs">
            <GameIcon
              v-for="a in pickedAugments(p.augments)"
              :key="a"
              :path="augment(a)?.icon"
              :size="22"
              round
              :title="augment(a)?.name"
              :extra-class="rarityClass(augment(a)?.rarity)"
            />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.team {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border);
  margin-bottom: 12px;
}

.head,
.player {
  display: grid;
  grid-template-columns: minmax(230px, 1.6fr) 60px 100px 120px 60px 70px 54px minmax(190px, 1.4fr);
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
}

.head {
  font-size: 11px;
  color: var(--muted);
  text-align: center;
}

.win .head {
  background: linear-gradient(90deg, rgb(62 229 155 / 16%), rgb(62 229 155 / 4%));
}

.loss .head {
  background: linear-gradient(90deg, rgb(255 95 122 / 16%), rgb(255 95 122 / 4%));
}

.title {
  text-align: left;
  font-size: 14px;
  color: var(--text);
}

.win .title strong {
  color: var(--green);
}

.loss .title strong {
  color: var(--red);
}

.player {
  border-top: 1px solid rgb(255 255 255 / 4%);
}

.win .player {
  background: rgb(62 229 155 / 3%);
}

.loss .player {
  background: rgb(255 95 122 / 3%);
}

.player.me {
  background: rgb(242 194 79 / 12%);
  box-shadow: inset 3px 0 0 var(--gold);
}

.player.friend {
  background: rgb(51 214 242 / 8%);
  box-shadow: inset 3px 0 0 var(--cyan);
}

.who {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.portrait {
  position: relative;
}

.level {
  position: absolute;
  left: -3px;
  bottom: -3px;
  min-width: 16px;
  height: 15px;
  border-radius: 8px;
  background: var(--bg);
  border: 1px solid var(--border-2);
  font-size: 9px;
  display: grid;
  place-items: center;
}

.mini {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.name {
  display: flex;
  flex-direction: column;
  min-width: 0;
  margin-left: 6px;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.small {
  font-size: 10px;
}

.center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 12px;
}

.cyan {
  color: var(--cyan);
}

.purple {
  color: var(--purple);
}

.dmg {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  text-align: center;
}

.track {
  height: 6px;
  border-radius: 3px;
  background: var(--bg);
  overflow: hidden;
}

.fill {
  height: 100%;
}

.win .fill {
  background: linear-gradient(90deg, var(--cyan), var(--green));
}

.loss .fill {
  background: linear-gradient(90deg, var(--purple), var(--red));
}

.gear {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.items {
  display: flex;
  gap: 2px;
}
</style>
