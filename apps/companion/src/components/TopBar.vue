<script setup lang="ts">
import { computed } from 'vue';
import logo from '../assets/logo.png';
import { api, profileIconPath } from '../lib/api';
import { IN_GAME_PHASES, phaseLabel, timeAgo } from '../lib/format';
import { account, go, selectAccount, store, type View } from '../lib/store';
import GameIcon from './GameIcon.vue';

const tabs: { id: View; label: string }[] = [
  { id: 'overview', label: 'Resumen' },
  { id: 'mayhem', label: 'ARAM: Caos' },
  { id: 'matches', label: 'Partidas' },
  { id: 'champions', label: 'Campeones' },
  { id: 'squad', label: 'Squad' },
  { id: 'records', label: 'Récords' },
];

const connection = computed(() => {
  const s = store.status;
  if (!s) return { cls: '', text: 'Cargando…' };
  if (s.problem) return { cls: 'problem', text: s.problem };
  if (s.client === 'waiting') return { cls: '', text: 'LoL cerrado' };
  if (!s.summoner) return { cls: 'on', text: 'Esperando inicio de sesión' };
  if (s.phase && IN_GAME_PHASES.has(s.phase)) return { cls: 'ingame', text: phaseLabel(s.phase) };
  return { cls: 'on', text: phaseLabel(s.phase) };
});

const syncTitle = computed(() => {
  const s = store.status;
  if (s?.syncing) return 'Sincronizando…';
  return s?.lastSyncAt ? `Última sincronización ${timeAgo(s.lastSyncAt)}` : 'Sincronizar';
});
</script>

<template>
  <header class="topbar">
    <div class="brand" @click="go('overview')">
      <img :src="logo" alt="" class="logo" />
      <div class="wordmark">
        <span class="squad">SQUAD</span>
        <span class="stats">STATS</span>
      </div>
    </div>

    <nav class="tabs">
      <button v-for="t in tabs" :key="t.id" class="tab" :class="{ active: store.view === t.id, mayhem: t.id === 'mayhem' }" @click="go(t.id)">
        {{ t.label }}
      </button>
    </nav>

    <div class="right">
      <div class="status" :class="connection.cls" :title="connection.text">
        <span class="dot"></span>
        <span class="status-text">{{ connection.text }}</span>
      </div>

      <button
        class="icon-btn"
        :title="syncTitle"
        :disabled="store.status?.client !== 'connected' || store.status?.syncing"
        @click="api.syncNow()"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" :class="{ spinning: store.status?.syncing }">
          <path d="M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8M21 4v5h-5M3 20v-5h5" />
        </svg>
      </button>

      <label class="account" :title="account ? `${account.gameName}#${account.tagLine}` : ''">
        <GameIcon :path="account ? profileIconPath(account.profileIcon) : null" :size="30" round />
        <select
          v-if="store.accounts.length > 1"
          :value="store.puuid ?? ''"
          @change="selectAccount(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="a in store.accounts" :key="a.puuid" :value="a.puuid">{{ a.gameName }}#{{ a.tagLine }}</option>
        </select>
        <span v-else class="account-name">{{ account?.gameName ?? 'Sin cuenta' }}</span>
      </label>

      <button class="icon-btn" :class="{ active: store.view === 'settings' }" title="Ajustes" @click="go('settings')">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </svg>
      </button>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  gap: 24px;
  height: 64px;
  padding: 0 22px;
  border-bottom: 1px solid var(--border);
  background: linear-gradient(180deg, rgb(16 23 61 / 85%), rgb(7 11 34 / 70%));
  backdrop-filter: blur(10px);
  flex: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.logo {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  box-shadow: var(--glow-gold);
}

.wordmark {
  display: flex;
  flex-direction: column;
  line-height: 1;
}

.squad {
  font-family: Georgia, 'Times New Roman', serif;
  font-weight: 800;
  font-size: 18px;
  letter-spacing: 0.04em;
  background: linear-gradient(180deg, var(--gold-2), var(--gold) 55%, var(--gold-3));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.stats {
  font-size: 9px;
  letter-spacing: 0.5em;
  color: var(--cyan);
  margin-top: 3px;
}

.tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgb(7 11 34 / 60%);
  border: 1px solid var(--border);
}

.tab {
  height: 32px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  font-weight: 600;
}

.tab:hover {
  color: var(--text);
}

.tab.active {
  color: #1b1408;
  background: linear-gradient(180deg, var(--gold-2), var(--gold) 55%, var(--gold-3));
  box-shadow: var(--glow-gold);
}

.tab.mayhem:not(.active) {
  color: #c9b3ff;
}

.tab.mayhem.active {
  color: #fff;
  background: linear-gradient(180deg, #b48cff, var(--purple) 55%, #6b3fd6);
  box-shadow: 0 0 0 1px rgb(155 107 255 / 50%), 0 0 18px rgb(155 107 255 / 30%);
}


.right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.status {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--border);
  font-size: 12px;
  color: var(--muted);
  max-width: 240px;
}

.status-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--faint);
  flex: none;
}

.status.on .dot {
  background: var(--cyan);
  box-shadow: 0 0 8px var(--cyan);
}

.status.ingame {
  color: var(--gold-2);
  border-color: rgb(242 194 79 / 40%);
}

.status.ingame .dot {
  background: var(--gold);
  box-shadow: 0 0 8px var(--gold);
  animation: pulse 1.4s ease-in-out infinite;
}

.status.problem {
  color: var(--red);
  border-color: rgb(255 95 122 / 40%);
}

.status.problem .dot {
  background: var(--red);
}

@keyframes pulse {
  50% {
    opacity: 0.4;
  }
}

.icon-btn {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--muted);
  cursor: pointer;
}

.icon-btn:hover:not(:disabled),
.icon-btn.active {
  color: var(--gold-2);
  border-color: rgb(242 194 79 / 50%);
}

.icon-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.spinning {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.account {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 12px 0 4px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--card);
}

.account select {
  background: transparent;
  border: 0;
  outline: none;
  font-weight: 600;
  cursor: pointer;
  max-width: 160px;
}

.account-name {
  font-weight: 600;
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
