<script setup lang="ts">
import { computed } from 'vue';
import { categoryLabel, clock, duration, shortDate } from '../lib/format';
import { findMatch, store } from '../lib/store';
import MatchDetail from './match/MatchDetail.vue';
import SideDrawer from './SideDrawer.vue';

const match = computed(() => (store.openMatch ? findMatch(store.openMatch) : null));
</script>

<template>
  <SideDrawer v-if="store.openMatch" :width="1180" @close="store.openMatch = null">
    <div v-if="match" class="head">
      <h2>{{ categoryLabel(match.category) }}</h2>
      <span class="muted">{{ shortDate(match.createdAt) }} · {{ clock(match.createdAt) }} · {{ duration(match.durationSec) }} · Parche {{ match.patch }}</span>
      <span class="result" :class="match.remake ? 'muted' : match.me.win ? 'win-text' : 'loss-text'">
        {{ match.remake ? 'Remake' : match.me.win ? 'Victoria' : 'Derrota' }}
      </span>
    </div>
    <div class="body">
      <MatchDetail :match-key="store.openMatch" />
    </div>
  </SideDrawer>
</template>

<style scoped>
.head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 14px;
  padding-right: 40px;
}

h2 {
  margin: 0;
  font-size: 22px;
}

.result {
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.body {
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid var(--border);
}
</style>
