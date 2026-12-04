import { computed, reactive } from 'vue';
import {
  api,
  on,
  type Account,
  type ServerInfo,
  type GameData,
  type MatchRow,
  type RankSnapshot,
  type Status,
} from './api';

export type View = 'overview' | 'mayhem' | 'matches' | 'champions' | 'squad' | 'records' | 'settings';

export const store = reactive({
  ready: false,
  view: 'overview' as View,
  status: null as Status | null,
  server: { url: '', customUrl: '', builtInUrl: '', hasAppKey: false, installId: '' } as ServerInfo,
  autostart: false,
  version: '',
  dataDir: '',
  accounts: [] as Account[],
  puuid: null as string | null,
  matches: [] as MatchRow[],
  ranked: [] as RankSnapshot[],
  gameData: { champions: {}, items: {}, augments: {}, spells: {}, perks: {}, perkStyles: [] } as GameData,
  openMatch: null as string | null,
  openChampion: null as number | null,
  filters: {
    category: 'all',
    championId: 0,
    patch: 'all',
  },
});

export const account = computed(() => store.accounts.find((a) => a.puuid === store.puuid) ?? null);

export const filtered = computed(() =>
  store.matches.filter(
    (m) =>
      (store.filters.category === 'all' || m.category === store.filters.category) &&
      (store.filters.championId === 0 || m.me.championId === store.filters.championId) &&
      (store.filters.patch === 'all' || m.patch === store.filters.patch),
  ),
);

export const byModeAndPatch = computed(() =>
  store.matches.filter(
    (m) =>
      (store.filters.category === 'all' || m.category === store.filters.category) &&
      (store.filters.patch === 'all' || m.patch === store.filters.patch),
  ),
);

export const patches = computed(() =>
  [...new Set(store.matches.map((m) => m.patch))].sort((a, b) =>
    b.localeCompare(a, undefined, { numeric: true }),
  ),
);

export const championsPlayed = computed(() => {
  const ids = [...new Set(store.matches.map((m) => m.me.championId))];
  return ids
    .map((id) => ({ id, name: champion(id)?.name ?? `#${id}` }))
    .sort((a, b) => a.name.localeCompare(b.name));
});

export const categoryCounts = computed(() => {
  const counts = new Map<string, number>();
  for (const m of store.matches) counts.set(m.category, (counts.get(m.category) ?? 0) + 1);
  return counts;
});

export function champion(id: number) {
  return store.gameData.champions[id];
}

export function item(id: number) {
  return store.gameData.items[id];
}

export function augment(id: number) {
  return store.gameData.augments[id];
}

export function isEventAugment(id: number) {
  return !!store.gameData.augments[id]?.event;
}

export function pickedAugments(ids: number[]) {
  return ids.filter((id) => !isEventAugment(id));
}

export function spell(id: number) {
  return store.gameData.spells[id];
}

export function perk(id: number) {
  return store.gameData.perks[id];
}

export function perkStyle(id: number) {
  return store.gameData.perkStyles.find((s) => s.id === id);
}

export function findMatch(key: string) {
  return store.matches.find((m) => m.key === key) ?? null;
}

export async function loadMatches() {
  if (!store.puuid) {
    store.matches = [];
    store.ranked = [];
    return;
  }
  const [matches, ranked] = await Promise.all([api.getMatches(store.puuid), api.getRanked(store.puuid)]);
  store.matches = matches;
  store.ranked = ranked;
}

export async function loadAccounts() {
  store.accounts = await api.getAccounts();
  const current = store.status?.puuid;
  if (current && store.accounts.some((a) => a.puuid === current) && !store.puuid) {
    store.puuid = current;
  }
  if (!store.puuid && store.accounts.length) {
    store.puuid = store.accounts[0].puuid;
  }
}

export async function loadGameData() {
  store.gameData = await api.getGameData();
}

export async function selectAccount(puuid: string) {
  store.puuid = puuid;
  store.filters.championId = 0;
  await loadMatches();
}

export function go(view: View) {
  store.view = view;
  store.openMatch = null;
  store.openChampion = null;
}

let reloadTimer: ReturnType<typeof setTimeout> | undefined;
function scheduleReload() {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(async () => {
    await loadAccounts();
    await loadMatches();
  }, 400);
}

export async function init() {
  const state = await api.getState();
  store.status = state.status;
  store.server = state.server;
  store.autostart = state.autostart;
  store.version = state.version;
  store.dataDir = state.dataDir;
  await Promise.all([loadAccounts(), loadGameData()]);
  await loadMatches();
  store.ready = true;

  await on<Status>('status', (status) => {
    const previous = store.status?.puuid;
    store.status = status;
    if (status.puuid && status.puuid !== previous && !store.puuid) {
      store.puuid = status.puuid;
      scheduleReload();
    }
  });
  await on('matches-updated', scheduleReload);
  await on('accounts-updated', scheduleReload);
  await on('ranked-updated', scheduleReload);
  await on('game-data-updated', loadGameData);
}
