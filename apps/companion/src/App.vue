<script setup lang="ts">
import { onMounted } from 'vue';
import MatchDrawer from './components/MatchDrawer.vue';
import TopBar from './components/TopBar.vue';
import ChampionsView from './views/ChampionsView.vue';
import MatchesView from './views/MatchesView.vue';
import MayhemView from './views/MayhemView.vue';
import OverviewView from './views/OverviewView.vue';
import RecordsView from './views/RecordsView.vue';
import SettingsView from './views/SettingsView.vue';
import SquadView from './views/SquadView.vue';
import { init, store } from './lib/store';

const views = {
  overview: OverviewView,
  matches: MatchesView,
  mayhem: MayhemView,
  champions: ChampionsView,
  squad: SquadView,
  records: RecordsView,
  settings: SettingsView,
};

onMounted(init);
</script>

<template>
  <div class="layout">
    <TopBar />
    <main>
      <div class="content">
        <div v-if="!store.ready" class="loading muted">Cargando…</div>
        <KeepAlive v-else>
          <component :is="views[store.view]" />
        </KeepAlive>
      </div>
    </main>
    <MatchDrawer />
  </div>
</template>

<style scoped>
.layout {
  display: flex;
  flex-direction: column;
  height: 100%;
}

main {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.content {
  max-width: 1480px;
  margin: 0 auto;
  padding: 22px 28px 40px;
}

.loading {
  padding: 40px;
}
</style>
