<script setup lang="ts">
import { computed, ref } from 'vue';
import { store } from '../lib/store';
import { mayhemRows } from '../lib/stats';
import MayhemAugments from './mayhem/MayhemAugments.vue';
import MayhemChampions from './mayhem/MayhemChampions.vue';
import MayhemMatches from './mayhem/MayhemMatches.vue';
import MayhemOverview from './mayhem/MayhemOverview.vue';

type Section = 'overview' | 'champions' | 'augments' | 'matches';

const sections: { id: Section; label: string }[] = [
  { id: 'overview', label: 'Resumen' },
  { id: 'champions', label: 'Campeones + aumentos' },
  { id: 'augments', label: 'Aumentos' },
  { id: 'matches', label: 'Partidas' },
];

const section = ref<Section>('overview');
const patch = ref('all');
const championFocus = ref<number | null>(null);

const all = computed(() => mayhemRows(store.matches));
const patches = computed(() =>
  [...new Set(all.value.map((m) => m.patch))].sort((a, b) => b.localeCompare(a, undefined, { numeric: true })),
);
const rows = computed(() => (patch.value === 'all' ? all.value : all.value.filter((m) => m.patch === patch.value)));

function openChampion(id: number) {
  championFocus.value = id;
  section.value = 'champions';
}
</script>

<template>
  <div class="mayhem">
    <header class="banner">
      <div>
        <div class="kicker">Modo</div>
        <h1>ARAM: Caos</h1>
        <p class="muted">{{ all.length }} partidas de Mayhem · aumentos, campeones y todo lo que te hace ganar</p>
      </div>
      <select v-model="patch" class="select">
        <option value="all">Todos los parches</option>
        <option v-for="p in patches" :key="p" :value="p">Parche {{ p }}</option>
      </select>
    </header>

    <nav class="sections">
      <button v-for="s in sections" :key="s.id" :class="{ active: section === s.id }" @click="section = s.id">{{ s.label }}</button>
    </nav>

    <div v-if="!all.length" class="card empty">
      <strong>Todavía no hay partidas de ARAM: Caos</strong>
      Juega una y aparece aquí en cuanto termine.
    </div>

    <template v-else>
      <MayhemOverview v-if="section === 'overview'" :rows="rows" @champion="openChampion" @see-matches="section = 'matches'" />
      <MayhemChampions v-else-if="section === 'champions'" v-model:focus="championFocus" :rows="rows" />
      <MayhemAugments v-else-if="section === 'augments'" :rows="rows" @champion="openChampion" />
      <MayhemMatches v-else :rows="rows" />
    </template>
  </div>
</template>

<style scoped>
.banner {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding: 22px 26px;
  border-radius: 18px;
  border: 1px solid rgb(155 107 255 / 35%);
  background:
    radial-gradient(600px 220px at 85% 0%, rgb(155 107 255 / 30%), transparent 70%),
    radial-gradient(400px 200px at 10% 120%, rgb(242 194 79 / 14%), transparent 70%),
    linear-gradient(160deg, var(--card-2), var(--card));
  margin-bottom: 14px;
}

.kicker {
  font-size: 11px;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: var(--purple);
}

h1 {
  margin: 4px 0 6px;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 34px;
  background: linear-gradient(180deg, #fff, var(--gold-2) 40%, var(--purple));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.banner p {
  margin: 0;
}

.sections {
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: rgb(7 11 34 / 60%);
  margin-bottom: 18px;
  width: fit-content;
}

.sections button {
  height: 34px;
  padding: 0 18px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--muted);
  font-weight: 700;
  cursor: pointer;
}

.sections button.active {
  color: #fff;
  background: linear-gradient(180deg, rgb(155 107 255 / 55%), rgb(155 107 255 / 25%));
  box-shadow: inset 0 0 0 1px rgb(155 107 255 / 60%), 0 0 16px rgb(155 107 255 / 25%);
}
</style>
