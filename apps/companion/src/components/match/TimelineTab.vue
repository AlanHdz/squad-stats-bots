<script setup lang="ts">
import { computed, ref } from 'vue';
import type { GameView, PlayerLine, TimelineEvent, TimelineView } from '../../lib/api';
import { eventDetail, minuteLabel } from '../../lib/format';
import { champion, store } from '../../lib/store';
import GameIcon from '../GameIcon.vue';
import { teamName, teamsOf } from './teams';

const props = defineProps<{ game: GameView; timeline: TimelineView }>();

type Filter = 'all' | 'kills' | 'objectives' | 'mine';
const filter = ref<Filter>('all');

const byId = computed(() => new Map(props.game.players.map((p) => [p.participantId, p])));
const me = computed(() => props.game.players.find((p) => p.puuid === store.puuid) ?? null);
const teams = computed(() => teamsOf(props.game));

function player(id: number): PlayerLine | undefined {
  return byId.value.get(id);
}

function teamOf(e: TimelineEvent): number {
  if (e.kind === 'BUILDING_KILL') {
    const other = teams.value.find((t) => t.id !== e.teamId);
    return other?.id ?? 0;
  }
  return player(e.killerId)?.teamId ?? 0;
}

function involvesMe(e: TimelineEvent) {
  const id = me.value?.participantId;
  return !!id && (e.killerId === id || e.victimId === id || e.assists.includes(id));
}

const events = computed(() =>
  props.timeline.events.filter((e) => {
    if (filter.value === 'kills') return e.kind === 'CHAMPION_KILL';
    if (filter.value === 'objectives') return e.kind !== 'CHAMPION_KILL';
    if (filter.value === 'mine') return involvesMe(e);
    return true;
  }),
);

const summary = computed(() =>
  teams.value.map((t) => {
    const evs = props.timeline.events;
    return {
      ...t,
      kills: evs.filter((e) => e.kind === 'CHAMPION_KILL' && player(e.killerId)?.teamId === t.id).length,
      towers: evs.filter((e) => e.kind === 'BUILDING_KILL' && e.teamId !== t.id && e.detail.includes('TURRET')).length,
      inhibitors: evs.filter((e) => e.kind === 'BUILDING_KILL' && e.teamId !== t.id && e.detail.startsWith('INHIBITOR')).length,
      dragons: evs.filter((e) => e.kind === 'ELITE_MONSTER_KILL' && e.detail.startsWith('DRAGON') && player(e.killerId)?.teamId === t.id).length,
      barons: evs.filter((e) => e.kind === 'ELITE_MONSTER_KILL' && e.detail.startsWith('BARON') && player(e.killerId)?.teamId === t.id).length,
    };
  }),
);
</script>

<template>
  <div class="timeline">
    <div class="summary">
      <div v-for="t in summary" :key="t.id" class="team" :class="t.id === 100 ? 'blue' : 'red'">
        <strong>{{ t.name }}</strong>
        <span><b>{{ t.kills }}</b> kills</span>
        <span><b>{{ t.towers }}</b> torres</span>
        <span><b>{{ t.inhibitors }}</b> inhibidores</span>
        <span><b>{{ t.dragons }}</b> dragones</span>
        <span><b>{{ t.barons }}</b> barones</span>
      </div>
    </div>

    <div class="filters">
      <button v-for="f in [
        { id: 'all', label: 'Todo' },
        { id: 'kills', label: 'Kills' },
        { id: 'objectives', label: 'Objetivos' },
        { id: 'mine', label: 'Donde participé' },
      ] as { id: Filter; label: string }[]" :key="f.id" :class="{ active: filter === f.id }" @click="filter = f.id">
        {{ f.label }}
      </button>
      <span class="faint small">{{ events.length }} eventos</span>
    </div>

    <div class="feed">
      <div
        v-for="(e, i) in events"
        :key="i"
        class="event"
        :class="[teamOf(e) === 100 ? 'blue' : teamOf(e) === 200 ? 'red' : '', { mine: involvesMe(e) }]"
      >
        <span class="time">{{ minuteLabel(e.atMs) }}</span>

        <template v-if="e.kind === 'CHAMPION_KILL'">
          <div class="actor">
            <template v-if="player(e.killerId)">
              <GameIcon :path="champion(player(e.killerId)!.championId)?.icon" :size="28" round />
              <span class="ellipsis">{{ player(e.killerId)!.gameName }}</span>
            </template>
            <span v-else class="muted">Ejecutado</span>
          </div>
          <span class="verb">⚔</span>
          <div class="actor">
            <GameIcon v-if="player(e.victimId)" :path="champion(player(e.victimId)!.championId)?.icon" :size="28" round extra-class="victim" />
            <span class="ellipsis">{{ player(e.victimId)?.gameName }}</span>
          </div>
          <div class="assists">
            <GameIcon v-for="a in e.assists" :key="a" :path="champion(player(a)?.championId ?? 0)?.icon" :size="18" round :title="player(a)?.gameName" />
          </div>
        </template>

        <template v-else>
          <div class="actor">
            <GameIcon v-if="player(e.killerId)" :path="champion(player(e.killerId)!.championId)?.icon" :size="28" round />
            <span class="ellipsis">{{ player(e.killerId)?.gameName ?? teamName(teamOf(e)) }}</span>
          </div>
          <span class="verb">{{ e.kind === 'BUILDING_KILL' ? '🏰' : '🐉' }}</span>
          <div class="objective">{{ eventDetail(e.kind, e.detail) }}</div>
          <div class="assists">
            <GameIcon v-for="a in e.assists" :key="a" :path="champion(player(a)?.championId ?? 0)?.icon" :size="18" round :title="player(a)?.gameName" />
          </div>
        </template>
      </div>
      <p v-if="!events.length" class="faint empty-feed">Sin eventos con este filtro.</p>
    </div>
  </div>
</template>

<style scoped>
.summary {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 12px;
}

.summary .team {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 12px;
  color: var(--muted);
}

.summary .team b {
  color: var(--text);
  font-size: 15px;
}

.summary .blue {
  background: rgb(51 214 242 / 8%);
  box-shadow: inset 3px 0 0 var(--cyan);
}

.summary .red {
  background: rgb(255 95 122 / 8%);
  box-shadow: inset 3px 0 0 var(--red);
}

.summary strong {
  color: var(--text);
}

.filters {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
}

.filters button {
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--muted);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.filters button.active {
  color: var(--text);
  border-color: var(--cyan);
  background: rgb(51 214 242 / 12%);
}

.small {
  font-size: 11px;
}

.feed {
  max-height: 520px;
  overflow-y: auto;
  padding-right: 6px;
}

.event {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr) 30px minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-radius: 8px;
  margin-bottom: 3px;
  font-size: 12px;
}

.event.blue {
  background: linear-gradient(90deg, rgb(51 214 242 / 10%), transparent 60%);
}

.event.red {
  background: linear-gradient(90deg, rgb(255 95 122 / 10%), transparent 60%);
}

.event.mine {
  box-shadow: inset 3px 0 0 var(--gold);
}

.time {
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}

.actor {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.actor :deep(.victim) {
  filter: grayscale(0.8);
}

.verb {
  text-align: center;
}

.objective {
  font-weight: 700;
  color: var(--gold-2);
}

.assists {
  display: flex;
  gap: 2px;
  justify-content: flex-end;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-feed {
  padding: 20px;
  text-align: center;
}
</style>
