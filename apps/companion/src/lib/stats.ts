import type { Mate, MatchRow } from './api';
import { dayKey, kdaRatio, perMinute } from './format';
import { augment, pickedAugments } from './store';

export interface Totals {
  games: number;
  wins: number;
  losses: number;
  winRate: number;
  kills: number;
  deaths: number;
  assists: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  kda: number;
  avgScore: number;
  mvp: number;
  ace: number;
  doubles: number;
  triples: number;
  quadras: number;
  pentas: number;
  multikills: number;
  avgDamage: number;
  damagePerMin: number;
  goldPerMin: number;
  csPerMin: number;
  damageShare: number;
  killParticipation: number;
  timePlayed: number;
}

export function counted(rows: MatchRow[]): MatchRow[] {
  return rows.filter((r) => !r.remake);
}

export function totals(rows: MatchRow[]): Totals {
  const games = counted(rows);
  const n = games.length || 1;
  const sum = (f: (r: MatchRow) => number) => games.reduce((acc, r) => acc + f(r), 0);
  const wins = games.filter((r) => r.me.win).length;
  const kills = sum((r) => r.me.kills);
  const deaths = sum((r) => r.me.deaths);
  const assists = sum((r) => r.me.assists);
  const doubles = sum((r) => r.me.doubles);
  const triples = sum((r) => r.me.triples);
  const quadras = sum((r) => r.me.quadras);
  const pentas = sum((r) => r.me.pentas);
  const minutes = sum((r) => r.durationSec) / 60 || 1;

  return {
    games: games.length,
    wins,
    losses: games.length - wins,
    winRate: games.length ? wins / games.length : 0,
    kills,
    deaths,
    assists,
    avgKills: kills / n,
    avgDeaths: deaths / n,
    avgAssists: assists / n,
    kda: kdaRatio(kills, deaths, assists),
    avgScore: sum((r) => r.me.score) / n,
    mvp: games.filter((r) => r.me.badge === 'MVP').length,
    ace: games.filter((r) => r.me.badge === 'ACE').length,
    doubles,
    triples,
    quadras,
    pentas,
    multikills: doubles + triples + quadras + pentas,
    avgDamage: sum((r) => r.me.damage) / n,
    damagePerMin: sum((r) => r.me.damage) / minutes,
    goldPerMin: sum((r) => r.me.gold) / minutes,
    csPerMin: sum((r) => r.me.cs) / minutes,
    damageShare: sum((r) => r.me.damageShare) / n,
    killParticipation: sum((r) => r.me.killParticipation) / n,
    timePlayed: rows.reduce((acc, r) => acc + r.durationSec, 0),
  };
}

export interface Group<K> {
  key: K;
  rows: MatchRow[];
  totals: Totals;
}

function groupBy<K>(rows: MatchRow[], keys: (r: MatchRow) => K[]): Group<K>[] {
  const map = new Map<K, MatchRow[]>();
  for (const row of rows) {
    for (const key of keys(row)) {
      const list = map.get(key);
      if (list) list.push(row);
      else map.set(key, [row]);
    }
  }
  return [...map.entries()].map(([key, list]) => ({ key, rows: list, totals: totals(list) }));
}

export function byChampion(rows: MatchRow[]): Group<number>[] {
  return groupBy(counted(rows), (r) => [r.me.championId]).sort((a, b) => b.totals.games - a.totals.games);
}

export function byAugment(rows: MatchRow[]): Group<number>[] {
  return groupBy(counted(rows), (r) => [...new Set(pickedAugments(r.me.augments))]).sort((a, b) => b.totals.games - a.totals.games);
}

export function byCategory(rows: MatchRow[]): Group<string>[] {
  return groupBy(rows, (r) => [r.category]).sort((a, b) => b.totals.games - a.totals.games);
}

export function byDay(rows: MatchRow[]): { key: string; first: number; rows: MatchRow[]; totals: Totals }[] {
  const out: { key: string; first: number; rows: MatchRow[]; totals: Totals }[] = [];
  for (const row of rows) {
    const key = dayKey(row.createdAt);
    const last = out[out.length - 1];
    if (last && last.key === key) last.rows.push(row);
    else out.push({ key, first: row.createdAt, rows: [row], totals: totals([]) });
  }
  for (const day of out) day.totals = totals(day.rows);
  return out;
}

export function augmentPairs(rows: MatchRow[], minGames = 2): Group<string>[] {
  return groupBy(counted(rows), (r) => {
    const ids = [...new Set(pickedAugments(r.me.augments))].sort((a, b) => a - b);
    const pairs: string[] = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) pairs.push(`${ids[i]}-${ids[j]}`);
    return pairs;
  })
    .filter((g) => g.totals.games >= minGames)
    .sort((a, b) => b.totals.winRate - a.totals.winRate || b.totals.games - a.totals.games);
}

export interface Streaks {
  current: number;
  currentWin: boolean;
  bestWin: number;
  worstLoss: number;
}

export function streaks(rows: MatchRow[]): Streaks {
  const games = counted(rows).slice().sort((a, b) => a.createdAt - b.createdAt);
  let bestWin = 0;
  let worstLoss = 0;
  let run = 0;
  let runWin = true;
  for (const g of games) {
    if (run === 0 || g.me.win === runWin) {
      run += 1;
      runWin = g.me.win;
    } else {
      run = 1;
      runWin = g.me.win;
    }
    if (runWin) bestWin = Math.max(bestWin, run);
    else worstLoss = Math.max(worstLoss, run);
  }
  return { current: run, currentWin: runWin, bestWin, worstLoss };
}

export function heatmap(rows: MatchRow[]) {
  const cells = Array.from({ length: 7 }, () => Array.from({ length: 8 }, () => ({ games: 0, wins: 0 })));
  for (const r of counted(rows)) {
    const d = new Date(r.createdAt);
    const cell = cells[d.getDay()][Math.floor(d.getHours() / 3)];
    cell.games += 1;
    if (r.me.win) cell.wins += 1;
  }
  const max = Math.max(1, ...cells.flat().map((c) => c.games));
  let best: { day: number; block: number; winRate: number; games: number } | null = null;
  cells.forEach((row, day) =>
    row.forEach((c, block) => {
      if (c.games >= 3) {
        const winRate = c.wins / c.games;
        if (!best || winRate > best.winRate) best = { day, block, winRate, games: c.games };
      }
    }),
  );
  return { cells, max, best: best as { day: number; block: number; winRate: number; games: number } | null };
}

export function byMonth(rows: MatchRow[], year: number) {
  const months = Array.from({ length: 12 }, (_, month) => ({
    month,
    games: 0,
    wins: 0,
    seconds: 0,
    champions: new Map<number, number>(),
  }));
  for (const r of rows) {
    const d = new Date(r.createdAt);
    if (d.getFullYear() !== year) continue;
    const m = months[d.getMonth()];
    m.seconds += r.durationSec;
    if (r.remake) continue;
    m.games += 1;
    if (r.me.win) m.wins += 1;
    m.champions.set(r.me.championId, (m.champions.get(r.me.championId) ?? 0) + 1);
  }
  return months.map((m) => {
    let top: number | undefined;
    let topCount = 0;
    for (const [id, count] of m.champions) {
      if (count > topCount) {
        top = id;
        topCount = count;
      }
    }
    return { month: m.month, games: m.games, wins: m.wins, seconds: m.seconds, topChampion: top };
  });
}

export interface RecordEntry {
  id: string;
  label: string;
  value: number;
  format: 'int' | 'compact' | 'decimal' | 'duration' | 'seconds';
  match: MatchRow;
}

export function records(rows: MatchRow[]): RecordEntry[] {
  const games = counted(rows);
  if (!games.length) return [];
  const pick = (
    id: string,
    label: string,
    format: RecordEntry['format'],
    f: (r: MatchRow) => number,
    lowest = false,
  ): RecordEntry => {
    const match = games.reduce((best, r) => (lowest ? f(r) < f(best) : f(r) > f(best)) ? r : best);
    return { id, label, value: f(match), format, match };
  };
  return [
    pick('kills', 'Más asesinatos', 'int', (r) => r.me.kills),
    pick('damage', 'Más daño a campeones', 'compact', (r) => r.me.damage),
    pick('assists', 'Más asistencias', 'int', (r) => r.me.assists),
    pick('score', 'Mejor score', 'decimal', (r) => r.me.score),
    pick('kda', 'Mejor KDA', 'decimal', (r) => kdaRatio(r.me.kills, r.me.deaths, r.me.assists)),
    pick('dpm', 'Más daño por minuto', 'compact', (r) => perMinute(r.me.damage, r.durationSec)),
    pick('taken', 'Más daño recibido', 'compact', (r) => r.me.taken),
    pick('healed', 'Más curación', 'compact', (r) => r.me.healed),
    pick('spree', 'Racha de asesinatos', 'int', (r) => r.me.largestSpree),
    pick('crit', 'Crítico más grande', 'int', (r) => r.me.largestCrit),
    pick('cc', 'Más control a enemigos', 'seconds', (r) => r.me.ccTime),
    pick('deaths', 'Más muertes', 'int', (r) => r.me.deaths),
    pick('longest', 'Partida más larga', 'duration', (r) => r.durationSec),
    pick('shortest', 'Partida más corta', 'duration', (r) => r.durationSec, true),
  ];
}

export function bestDay(rows: MatchRow[]) {
  const days = byDay(counted(rows).slice().sort((a, b) => b.createdAt - a.createdAt));
  return days.reduce<(typeof days)[number] | null>(
    (best, d) => (!best || d.rows.length > best.rows.length ? d : best),
    null,
  );
}

export interface Friend {
  puuid: string;
  gameName: string;
  tagLine: string;
  profileIcon: number;
  games: number;
  wins: number;
  winRate: number;
  myScore: number;
  theirScore: number;
  theirKda: number;
  lastPlayed: number;
  vsGames: number;
  vsWins: number;
  categories: Record<string, { games: number; wins: number }>;
  champions: Record<number, number>;
}

function newFriend(mate: Mate): Friend {
  return {
    puuid: mate.puuid,
    gameName: mate.gameName,
    tagLine: mate.tagLine,
    profileIcon: mate.profileIcon,
    games: 0,
    wins: 0,
    winRate: 0,
    myScore: 0,
    theirScore: 0,
    theirKda: 0,
    lastPlayed: 0,
    vsGames: 0,
    vsWins: 0,
    categories: {},
    champions: {},
  };
}

export function friends(rows: MatchRow[], minGames = 2): Friend[] {
  const map = new Map<string, Friend>();
  const kda = new Map<string, { k: number; d: number; a: number }>();
  const get = (mate: Mate) => {
    let friend = map.get(mate.puuid);
    if (!friend) {
      friend = newFriend(mate);
      map.set(mate.puuid, friend);
    }
    return friend;
  };

  for (const row of counted(rows)) {
    for (const mate of row.teammates) {
      const friend = get(mate);
      friend.games += 1;
      if (row.me.win) friend.wins += 1;
      friend.myScore += row.me.score;
      friend.theirScore += mate.score;
      const acc = kda.get(mate.puuid) ?? { k: 0, d: 0, a: 0 };
      acc.k += mate.kills;
      acc.d += mate.deaths;
      acc.a += mate.assists;
      kda.set(mate.puuid, acc);
      if (row.createdAt > friend.lastPlayed) {
        friend.lastPlayed = row.createdAt;
        friend.gameName = mate.gameName;
        friend.tagLine = mate.tagLine;
        friend.profileIcon = mate.profileIcon;
      }
      const cat = (friend.categories[row.category] ??= { games: 0, wins: 0 });
      cat.games += 1;
      if (row.me.win) cat.wins += 1;
      friend.champions[mate.championId] = (friend.champions[mate.championId] ?? 0) + 1;
    }
  }

  for (const row of counted(rows)) {
    for (const enemy of row.opponents) {
      const friend = map.get(enemy.puuid);
      if (friend) {
        friend.vsGames += 1;
        if (row.me.win) friend.vsWins += 1;
      }
    }
  }

  return [...map.values()]
    .filter((f) => f.games >= minGames)
    .map((f) => {
      const acc = kda.get(f.puuid) ?? { k: 0, d: 0, a: 0 };
      return {
        ...f,
        winRate: f.wins / f.games,
        myScore: f.myScore / f.games,
        theirScore: f.theirScore / f.games,
        theirKda: kdaRatio(acc.k, acc.d, acc.a),
      };
    })
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate);
}

export function topKey(record: Record<number, number>): number | undefined {
  let best: number | undefined;
  let bestCount = -1;
  for (const [key, count] of Object.entries(record)) {
    if (count > bestCount) {
      best = Number(key);
      bestCount = count;
    }
  }
  return best;
}

export function mayhemRows(rows: MatchRow[]): MatchRow[] {
  return rows.filter((r) => r.category === 'mayhem');
}

export function championAugment(rows: MatchRow[], minGames = 2): Group<string>[] {
  return groupBy(counted(rows), (r) => pickedAugments(r.me.augments).map((a) => `${r.me.championId}-${a}`))
    .filter((g) => g.totals.games >= minGames)
    .sort((a, b) => b.totals.winRate - a.totals.winRate || b.totals.games - a.totals.games);
}

export function best<K>(groups: Group<K>[], minGames: number, f: (g: Group<K>) => number, lowest = false): Group<K> | null {
  const eligible = groups.filter((g) => g.totals.games >= minGames);
  if (!eligible.length) return null;
  return eligible.reduce((acc, g) => {
    const diff = f(g) - f(acc);
    if (diff === 0) return g.totals.games > acc.totals.games ? g : acc;
    return (lowest ? diff < 0 : diff > 0) ? g : acc;
  });
}

export function byRarity(rows: MatchRow[]) {
  return ['kPrismatic', 'kGold', 'kSilver'].map((rarity) => {
    let picks = 0;
    let wins = 0;
    for (const m of counted(rows)) {
      for (const a of pickedAugments(m.me.augments)) {
        if (augment(a)?.rarity === rarity) {
          picks += 1;
          if (m.me.win) wins += 1;
        }
      }
    }
    return { rarity, picks, wins, winRate: picks ? wins / picks : 0 };
  });
}

export function byTag(rows: MatchRow[]) {
  const map = new Map<string, { picks: number; wins: number }>();
  for (const m of counted(rows)) {
    for (const a of pickedAugments(m.me.augments)) {
      for (const tag of augment(a)?.tags ?? []) {
        const t = map.get(tag) ?? { picks: 0, wins: 0 };
        t.picks += 1;
        if (m.me.win) t.wins += 1;
        map.set(tag, t);
      }
    }
  }
  return [...map.entries()]
    .map(([tag, v]) => ({ tag, picks: v.picks, wins: v.wins, winRate: v.wins / v.picks }))
    .sort((a, b) => b.picks - a.picks);
}

export function prismaticSplit(rows: MatchRow[]) {
  const games = counted(rows);
  const has = (r: MatchRow) => pickedAugments(r.me.augments).some((a) => augment(a)?.rarity === 'kPrismatic');
  return { with: totals(games.filter(has)), without: totals(games.filter((r) => !has(r))) };
}

export function topBy<K>(groups: Group<K>[], n: number, f: (g: Group<K>) => number) {
  return [...groups].sort((a, b) => f(b) - f(a) || b.totals.games - a.totals.games).slice(0, n);
}
