import { AwardCalculator, AwardWinner, PlayerWeek } from "./award.types";

const round2 = (n: number) => Math.round(n * 100) / 100;

export function pickWinners(award: AwardCalculator, players: PlayerWeek[]): AwardWinner[] {
  if (players.length === 0) return [];

  const scored = players.map((p) => ({
    playerId: p.playerId,
    games: p.games.length,
    value: round2(award.score(p.games))
  }));

  const values = scored.map((s) => s.value);
  const best = award.better === 'max' ? Math.max(...values) : Math.min(...values);

  if (award.minToWin !== undefined && best < award.minToWin) return [];

  return scored
    .filter((s) => s.value === best)
    .map((s) => ({ awardKey: award.key, ...s }));

}