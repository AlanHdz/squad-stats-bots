<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { api, type GameView, type TimelineView } from '../../lib/api';
import BuildTab from './BuildTab.vue';
import MetricsTab from './MetricsTab.vue';
import PerformanceTab from './PerformanceTab.vue';
import PostGameTab from './PostGameTab.vue';
import TimelineTab from './TimelineTab.vue';

type Tab = 'post' | 'performance' | 'build' | 'timeline' | 'metrics';

const props = defineProps<{ matchKey: string }>();

const tabs: { id: Tab; label: string }[] = [
  { id: 'post', label: 'Post Game' },
  { id: 'performance', label: 'Rendimiento' },
  { id: 'build', label: 'Build' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'metrics', label: 'Métricas' },
];

const tab = ref<Tab>('post');
const game = ref<GameView | null>(null);
const loading = ref(true);
const timeline = ref<TimelineView | null>(null);
const timelineState = ref<'idle' | 'loading' | 'ready' | 'missing' | 'error'>('idle');
const timelineError = ref('');

watch(
  () => props.matchKey,
  async (key) => {
    loading.value = true;
    game.value = await api.getMatch(key);
    loading.value = false;
    timeline.value = null;
    timelineState.value = 'idle';
  },
  { immediate: true },
);

const needsTimeline = computed(() => tab.value === 'timeline' || tab.value === 'metrics');

watch(needsTimeline, async (needed) => {
  if (!needed || timelineState.value !== 'idle') return;
  timelineState.value = 'loading';
  try {
    timeline.value = await api.getTimeline(props.matchKey);
    timelineState.value = timeline.value ? 'ready' : 'missing';
  } catch (err) {
    timelineError.value = String(err);
    timelineState.value = 'error';
  }
});
</script>

<template>
  <div class="detail" @click.stop>
    <nav class="tabs">
      <button v-for="t in tabs" :key="t.id" :class="{ active: tab === t.id }" @click="tab = t.id">{{ t.label }}</button>
    </nav>

    <div v-if="loading" class="state muted">Cargando partida…</div>
    <div v-else-if="!game" class="state muted">No encontré esta partida en la caché.</div>
    <template v-else>
      <PostGameTab v-if="tab === 'post'" :game="game" />
      <PerformanceTab v-else-if="tab === 'performance'" :game="game" />
      <BuildTab v-else-if="tab === 'build'" :game="game" />
      <template v-else>
        <div v-if="timelineState === 'loading'" class="state muted">Pidiendo la línea de tiempo al cliente de LoL…</div>
        <div v-else-if="timelineState === 'missing'" class="state muted">
          Esta partida todavía no tiene línea de tiempo guardada. Abre LoL y vuelve a intentarlo: se guarda la primera vez y después funciona sin el cliente.
        </div>
        <div v-else-if="timelineState === 'error'" class="state problem">No pude leer la línea de tiempo: {{ timelineError }}</div>
        <template v-else-if="timeline">
          <TimelineTab v-if="tab === 'timeline'" :game="game" :timeline="timeline" />
          <MetricsTab v-else :game="game" :timeline="timeline" />
        </template>
      </template>
    </template>
  </div>
</template>

<style scoped>
.detail {
  border-top: 1px solid var(--border);
  background: linear-gradient(180deg, rgb(7 11 34 / 70%), var(--panel));
  padding: 12px 16px 18px;
  cursor: default;
}

.tabs {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  background: rgb(7 11 34 / 70%);
  border: 1px solid var(--border);
  margin-bottom: 14px;
}

.tabs button {
  height: 36px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--muted);
  font-weight: 700;
  cursor: pointer;
}

.tabs button:hover {
  color: var(--text);
}

.tabs button.active {
  color: var(--gold-2);
  background: linear-gradient(180deg, rgb(242 194 79 / 18%), rgb(242 194 79 / 6%));
  box-shadow: inset 0 0 0 1px rgb(242 194 79 / 40%);
}

.state {
  padding: 30px 12px;
  text-align: center;
}

.problem {
  color: var(--red);
}
</style>
