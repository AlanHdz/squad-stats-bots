export const CATEGORIES: { id: string; label: string }[] = [
  { id: 'all', label: 'Todo' },
  { id: 'mayhem', label: 'ARAM: Caos' },
  { id: 'solo', label: 'Solo/Duo' },
  { id: 'flex', label: 'Flex' },
  { id: 'normal', label: 'Normales' },
  { id: 'aram', label: 'ARAM' },
  { id: 'arena', label: 'Arena' },
  { id: 'custom', label: 'Personalizadas' },
  { id: 'bots', label: 'Contra bots' },
  { id: 'other', label: 'Otros modos' },
];

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

export function categoryLabel(id: string): string {
  return CATEGORY_LABELS[id] ?? id;
}

const PHASES: Record<string, string> = {
  None: 'En el cliente',
  Lobby: 'En sala',
  Matchmaking: 'Buscando partida',
  ReadyCheck: 'Partida encontrada',
  ChampSelect: 'Selección de campeón',
  GameStart: 'En partida',
  InProgress: 'En partida',
  Reconnect: 'Reconectando',
  WaitingForStats: 'Fin de partida',
  PreEndOfGame: 'Fin de partida',
  EndOfGame: 'Fin de partida',
};

export function phaseLabel(phase: string | null): string {
  return phase ? (PHASES[phase] ?? 'En el cliente') : 'En el cliente';
}

export const IN_GAME_PHASES = new Set(['GameStart', 'InProgress', 'Reconnect']);

export function compact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

export function decimal(n: number, digits = 1): string {
  return Number.isFinite(n) ? n.toFixed(digits) : '0.0';
}

export function percent(n: number, digits = 1): string {
  return `${(n * 100).toFixed(digits)}%`;
}

export function kdaRatio(kills: number, deaths: number, assists: number): number {
  return (kills + assists) / Math.max(deaths, 1);
}

export function duration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function clock(ms: number): string {
  return new Date(ms).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(ms: number): string {
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `hace ${days} d`;
  return new Date(ms).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function hours(totalSec: number): string {
  const h = totalSec / 3600;
  return h >= 10 ? `${Math.round(h)} h` : `${h.toFixed(1)} h`;
}

export function rarityClass(rarity: string | undefined): string {
  switch (rarity) {
    case 'kPrismatic':
      return 'rarity-prismatic';
    case 'kGold':
      return 'rarity-gold';
    case 'kSilver':
      return 'rarity-silver';
    default:
      return 'rarity-none';
  }
}

export function rarityLabel(rarity: string | undefined): string {
  switch (rarity) {
    case 'kPrismatic':
      return 'Prismático';
    case 'kGold':
      return 'Oro';
    case 'kSilver':
      return 'Plata';
    default:
      return '—';
  }
}

export const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const TIERS: Record<string, { label: string; color: string }> = {
  IRON: { label: 'Hierro', color: '#8a7b74' },
  BRONZE: { label: 'Bronce', color: '#c0794a' },
  SILVER: { label: 'Plata', color: '#aab4c3' },
  GOLD: { label: 'Oro', color: '#f2c24f' },
  PLATINUM: { label: 'Platino', color: '#3fd1c0' },
  EMERALD: { label: 'Esmeralda', color: '#3ee59b' },
  DIAMOND: { label: 'Diamante', color: '#6fa8ff' },
  MASTER: { label: 'Maestro', color: '#b46cff' },
  GRANDMASTER: { label: 'Gran Maestro', color: '#ff5f7a' },
  CHALLENGER: { label: 'Retador', color: '#ffdf86' },
};

export function tierLabel(tier: string, division: string): string {
  const t = TIERS[tier]?.label ?? tier;
  const apex = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(tier);
  return apex || !division || division === 'NA' ? t : `${t} ${division}`;
}

export function tierColor(tier: string): string {
  return TIERS[tier]?.color ?? 'var(--muted)';
}

export function queueTypeLabel(queueType: string): string {
  return queueType === 'RANKED_SOLO_5x5' ? 'Solo/Duo' : queueType === 'RANKED_FLEX_SR' ? 'Flex' : queueType;
}

export function perMinute(value: number, durationSec: number): number {
  return durationSec > 0 ? value / (durationSec / 60) : 0;
}

export function dayLabel(ms: number): string {
  const d = new Date(ms);
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(d)) / 86_400_000);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  return d.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function shortDate(ms: number): string {
  return new Date(ms).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
}

const TAGS: Record<string, string> = {
  kDamage: 'Daño',
  kUtility: 'Utilidad',
  kSpeed: 'Velocidad',
  kTank: 'Tanque',
  kHealing: 'Curación',
  kShielding: 'Escudos',
  kCrowdControl: 'Control',
  kSurvivability: 'Supervivencia',
  kResilience: 'Resistencia',
  kGeneral: 'General',
  kQuest: 'Misión',
  kAlly: 'Aliados',
  kMobility: 'Movilidad',
  kAttackSpeed: 'Vel. de ataque',
};

export function streakLabel(n: number, win: boolean): string {
  const word = win ? (n === 1 ? 'victoria' : 'victorias') : n === 1 ? 'derrota' : 'derrotas';
  return `${n} ${word} ${n === 1 ? 'seguida' : 'seguidas'}`;
}

export function times(n: number): string {
  return n === 1 ? '1 vez' : `${n} veces`;
}

export function tagLabel(tag: string): string {
  return TAGS[tag] ?? tag.replace(/^k/, '');
}

export function minuteLabel(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const LANES: Record<string, string> = { TOP_LANE: 'Superior', MID_LANE: 'Medio', BOT_LANE: 'Inferior' };
const TOWERS: Record<string, string> = {
  OUTER_TURRET: 'Torre exterior',
  INNER_TURRET: 'Torre interior',
  BASE_TURRET: 'Torre de inhibidor',
  NEXUS_TURRET: 'Torre del nexo',
};
const MONSTERS: Record<string, string> = {
  BARON_NASHOR: 'Barón Nashor',
  RIFTHERALD: 'Heraldo',
  HORDE: 'Larva del Vacío',
  ATAKHAN: 'Atakhan',
  ELDER_DRAGON: 'Dragón Anciano',
  AIR_DRAGON: 'Dragón de Nube',
  FIRE_DRAGON: 'Dragón Infernal',
  EARTH_DRAGON: 'Dragón de Montaña',
  WATER_DRAGON: 'Dragón de Océano',
  HEXTECH_DRAGON: 'Dragón Hextech',
  CHEMTECH_DRAGON: 'Dragón Quimtech',
};

export function eventDetail(kind: string, detail: string): string {
  const [a, b] = detail.split('|');
  if (kind === 'BUILDING_KILL') {
    const what = a === 'INHIBITOR_BUILDING' ? 'Inhibidor' : (TOWERS[a] ?? 'Estructura');
    return LANES[b] ? `${what} · ${LANES[b]}` : what;
  }
  if (kind === 'ELITE_MONSTER_KILL') {
    return MONSTERS[b] ?? MONSTERS[a] ?? (a === 'DRAGON' ? 'Dragón' : a);
  }
  return '';
}
