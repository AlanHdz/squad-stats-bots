import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

export type ClientState = 'waiting' | 'connected';

export interface Status {
  client: ClientState;
  puuid: string | null;
  summoner: string | null;
  phase: string | null;
  syncing: boolean;
  lastSyncAt: number | null;
  lastSyncCached: number;
  lastSyncUploaded: number;
  lastSyncError: string | null;
  cachedTotal: number;
  uploadedTotal: number;
  problem: string | null;
}

export interface ServerInfo {
  url: string;
  customUrl: string;
  builtInUrl: string;
  hasAppKey: boolean;
  installId: string;
}

export interface AppState {
  server: ServerInfo;
  status: Status;
  autostart: boolean;
  version: string;
  dataDir: string;
}

export interface Account {
  puuid: string;
  gameName: string;
  tagLine: string;
  profileIcon: number;
  lastSeenMs: number;
  games: number;
}

export interface PlayerLine {
  participantId: number;
  puuid: string;
  gameName: string;
  tagLine: string;
  profileIcon: number;
  championId: number;
  teamId: number;
  win: boolean;
  champLevel: number;
  kills: number;
  deaths: number;
  assists: number;
  killParticipation: number;
  damageShare: number;
  damage: number;
  taken: number;
  mitigated: number;
  healed: number;
  gold: number;
  cs: number;
  vision: number;
  items: number[];
  spells: number[];
  augments: number[];
  perks: number[];
  primaryStyle: number;
  subStyle: number;
  doubles: number;
  triples: number;
  quadras: number;
  pentas: number;
  ccTime: number;
  turretKills: number;
  firstBlood: boolean;
  largestCrit: number;
  largestSpree: number;
  objectiveDamage: number;
  score: number;
  badge: 'MVP' | 'ACE' | null;
}

export interface Mate {
  puuid: string;
  gameName: string;
  tagLine: string;
  profileIcon: number;
  championId: number;
  kills: number;
  deaths: number;
  assists: number;
  damage: number;
  score: number;
}

export interface MatchRow {
  key: string;
  createdAt: number;
  durationSec: number;
  queueId: number;
  gameMode: string;
  category: string;
  patch: string;
  remake: boolean;
  me: PlayerLine;
  teammates: Mate[];
  opponents: Mate[];
}

export interface GameView {
  key: string;
  gameId: number;
  createdAt: number;
  durationSec: number;
  queueId: number;
  gameMode: string;
  category: string;
  patch: string;
  remake: boolean;
  players: PlayerLine[];
}

export interface Entry {
  name: string;
  icon: string;
  rarity?: string;
  tags?: string[];
  event?: boolean;
}

export interface RankSnapshot {
  queueType: string;
  tier: string;
  division: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  takenMs: number;
}

export interface PerkStyle {
  id: number;
  name: string;
  icon: string;
  slots: number[][];
}

export interface GameData {
  champions: Record<string, Entry>;
  items: Record<string, Entry>;
  augments: Record<string, Entry>;
  spells: Record<string, Entry>;
  perks: Record<string, Entry>;
  perkStyles: PerkStyle[];
}

export interface PlayerFrame {
  participantId: number;
  gold: number;
  xp: number;
  cs: number;
  level: number;
}

export interface TimelineEvent {
  atMs: number;
  kind: 'CHAMPION_KILL' | 'BUILDING_KILL' | 'ELITE_MONSTER_KILL' | string;
  killerId: number;
  victimId: number;
  assists: number[];
  teamId: number;
  detail: string;
}

export interface TimelineView {
  frames: { atMs: number; players: PlayerFrame[] }[];
  events: TimelineEvent[];
}

export const api = {
  getState: () => invoke<AppState>('get_state'),
  setServerUrl: (url: string) => invoke<ServerInfo>('set_server_url', { url }),
  setAutostart: (enabled: boolean) => invoke<boolean>('set_autostart', { enabled }),
  syncNow: () => invoke<void>('sync_now'),
  getAccounts: () => invoke<Account[]>('get_accounts'),
  getMatches: (puuid: string) => invoke<MatchRow[]>('get_matches', { puuid }),
  getMatch: (key: string) => invoke<GameView | null>('get_match', { key }),
  getGameData: () => invoke<GameData>('get_game_data'),
  getRanked: (puuid: string) => invoke<RankSnapshot[]>('get_ranked', { puuid }),
  getTimeline: (key: string) => invoke<TimelineView | null>('get_timeline', { key }),
};

export function on<T>(event: string, handler: (payload: T) => void): Promise<UnlistenFn> {
  return listen<T>(event, (e) => handler(e.payload));
}

const ASSET_BASE = navigator.userAgent.includes('Windows') ? 'http://lcu.localhost' : 'lcu://localhost';

export function assetUrl(path: string | undefined | null): string | undefined {
  if (!path) return undefined;
  return `${ASSET_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export function profileIconPath(id: number): string {
  return `/lol-game-data/assets/v1/profile-icons/${id}.jpg`;
}
