<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { GameView } from '../../lib/api';
import { rarityClass, rarityLabel } from '../../lib/format';
import { augment, champion, isEventAugment, item, perk, perkStyle, pickedAugments, spell, store } from '../../lib/store';
import GameIcon from '../GameIcon.vue';

const props = defineProps<{ game: GameView }>();

const selectedId = ref(0);
watch(
  () => props.game,
  (g) => (selectedId.value = (g.players.find((p) => p.puuid === store.puuid) ?? g.players[0])?.participantId ?? 0),
  { immediate: true },
);

const player = computed(() => props.game.players.find((p) => p.participantId === selectedId.value) ?? null);
const chosen = computed(() => new Set(player.value?.perks ?? []));
const primary = computed(() => (player.value ? perkStyle(player.value.primaryStyle) : undefined));
const secondary = computed(() => (player.value ? perkStyle(player.value.subStyle) : undefined));
const secondarySlots = computed(() => secondary.value?.slots.slice(1) ?? []);
</script>

<template>
  <div v-if="player" class="build">
    <div class="pickers">
      <div class="side">
        <button
          v-for="p in game.players.filter((x) => x.teamId === game.players[0].teamId)"
          :key="p.participantId"
          :class="{ active: p.participantId === selectedId }"
          :title="p.gameName"
          @click="selectedId = p.participantId"
        >
          <GameIcon :path="champion(p.championId)?.icon" :size="34" />
        </button>
      </div>
      <div class="who">
        <strong>{{ player.gameName }}</strong>
        <span class="muted">{{ champion(player.championId)?.name }}</span>
      </div>
      <div class="side">
        <button
          v-for="p in game.players.filter((x) => x.teamId !== game.players[0].teamId)"
          :key="p.participantId"
          :class="{ active: p.participantId === selectedId }"
          :title="p.gameName"
          @click="selectedId = p.participantId"
        >
          <GameIcon :path="champion(p.championId)?.icon" :size="34" />
        </button>
      </div>
    </div>

    <section v-if="player.perks.length && primary" class="block">
      <h4>Runas</h4>
      <div class="runes">
        <div class="tree">
          <div class="tree-head">
            <GameIcon :path="primary.icon" :size="30" round />
            <strong>{{ primary.name }}</strong>
          </div>
          <div v-for="(slot, i) in primary.slots" :key="i" class="slot" :class="{ keystone: i === 0 }">
            <GameIcon
              v-for="id in slot"
              :key="id"
              :path="perk(id)?.icon"
              :size="i === 0 ? 46 : 34"
              round
              :title="perk(id)?.name"
              :extra-class="chosen.has(id) ? 'rune on' : 'rune off'"
            />
          </div>
        </div>
        <div v-if="secondary" class="tree">
          <div class="tree-head">
            <GameIcon :path="secondary.icon" :size="30" round />
            <strong>{{ secondary.name }}</strong>
          </div>
          <div v-for="(slot, i) in secondarySlots" :key="i" class="slot">
            <GameIcon
              v-for="id in slot"
              :key="id"
              :path="perk(id)?.icon"
              :size="34"
              round
              :title="perk(id)?.name"
              :extra-class="chosen.has(id) ? 'rune on' : 'rune off'"
            />
          </div>
        </div>
        <div class="spells-box">
          <h5>Hechizos</h5>
          <div class="spells">
            <div v-for="s in player.spells" :key="s" class="spell">
              <GameIcon :path="spell(s)?.icon" :size="34" />
              <span class="small muted">{{ spell(s)?.name }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section v-if="player.augments.length" class="block">
      <h4>Aumentos</h4>
      <div class="aug-grid">
        <div v-for="(a, i) in pickedAugments(player.augments)" :key="a" class="aug">
          <span class="slot-n">{{ i + 1 }}</span>
          <GameIcon :path="augment(a)?.icon" :size="40" round :extra-class="rarityClass(augment(a)?.rarity)" />
          <div>
            <strong>{{ augment(a)?.name ?? `Aumento #${a}` }}</strong>
            <div class="small" :class="rarityClass(augment(a)?.rarity)">{{ rarityLabel(augment(a)?.rarity) }}</div>
          </div>
        </div>
      </div>
      <div v-if="player.augments.some(isEventAugment)" class="event-row">
        <span class="faint small">Del evento de la partida (no los eliges tú):</span>
        <span v-for="a in player.augments.filter(isEventAugment)" :key="a" class="event-chip">
          <GameIcon :path="augment(a)?.icon" :size="20" round />
          {{ augment(a)?.name?.trim() || 'Evento' }}
        </span>
      </div>
    </section>

    <section class="block">
      <h4>Ítems finales</h4>
      <div class="items">
        <div v-for="(id, i) in player.items" :key="i" class="item" :class="{ empty: !id }">
          <GameIcon :path="id ? item(id)?.icon : null" :size="44" :round="i === 6" />
          <span class="small muted">{{ id ? item(id)?.name : '—' }}</span>
        </div>
      </div>
    </section>

    <p class="note faint">
      El cliente de LoL no guarda el orden de compra de ítems, de habilidades ni de aumentos: aquí ves la build con la que terminó la partida.
      Los aumentos aparecen en el orden en que el juego los registra.
    </p>

  </div>
</template>

<style scoped>
.pickers {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}

.side {
  display: flex;
  gap: 6px;
}

.side button {
  padding: 2px;
  border-radius: 10px;
  border: 2px solid transparent;
  background: transparent;
  cursor: pointer;
  opacity: 0.55;
}

.side button.active {
  opacity: 1;
  border-color: var(--gold);
  box-shadow: var(--glow-gold);
}

.side button:hover {
  opacity: 1;
}

.who {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.block {
  border-top: 1px solid var(--border);
  padding: 14px 4px;
}

h4 {
  margin: 0 0 12px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--gold-2);
}

h5 {
  margin: 0 0 10px;
  font-size: 11px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.runes {
  display: grid;
  grid-template-columns: 1fr 1fr 220px;
  gap: 18px;
}

.tree {
  padding: 12px;
  border-radius: 12px;
  background: var(--card);
  border: 1px solid var(--border);
}

.tree-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.slot {
  display: flex;
  justify-content: space-around;
  padding: 8px 0;
}

.slot.keystone {
  border-bottom: 1px solid var(--border);
  margin-bottom: 4px;
}

.slot :deep(.rune) {
  background: transparent;
  border: 0;
}

.slot :deep(.rune.off) {
  opacity: 0.22;
  filter: grayscale(1);
}

.slot :deep(.rune.on) {
  box-shadow: 0 0 0 2px var(--cyan), 0 0 14px rgb(51 214 242 / 40%);
}

.spells {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.spell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.aug-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.aug {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 12px;
  background: var(--card);
  border: 1px solid var(--border);
}

.slot-n {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--card-2);
  color: var(--muted);
  font-size: 11px;
  font-weight: 700;
}

.small {
  font-size: 11px;
}

.rarity-prismatic.small {
  color: #c58cff;
}

.rarity-gold.small {
  color: var(--gold);
}

.rarity-silver.small {
  color: #aab4c3;
}

.items {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 10px;
}

.item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}

.item.empty {
  opacity: 0.4;
}

.event-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.event-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px 3px 3px;
  border-radius: 999px;
  background: var(--card-2);
  border: 1px solid var(--border);
  font-size: 11px;
}

.note {
  font-size: 12px;
  margin: 6px 4px 0;
}
</style>
