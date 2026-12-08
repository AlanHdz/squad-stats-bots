import { Prisma } from "../generated/prisma/client";
import { LcuGame } from "./lcu-game.schema";

export const MAYHEM_QUEUE_ID = 2400;
const REMAKE_MAX_SEC = 300;
const SKIPPED_CUSTOM_MODES = new Set(['PRACTICETOOL', 'TUTORIAL']);
const AUGMENT_SLOTS = [1, 2, 3, 4, 5, 6] as const;

export const lcuMatchId = (game: LcuGame) => `${game.platformId}_${game.gameId}`;

export const isCustom = (game: LcuGame) => game.gameType === 'CUSTOM_GAME';

export const shouldStore = (game: LcuGame) => isCustom(game) ? !SKIPPED_CUSTOM_MODES.has(game.gameMode) : game.queueId === MAYHEM_QUEUE_ID;

export const isRemake = (game: LcuGame) => !isCustom(game) && 
  (game.gameDuration < REMAKE_MAX_SEC || game.participants.some((p) => p.stats.gameEndedInEarlySurrender))

export const participantPuuids = (game: LcuGame) =>
  new Map(game.participantIdentities.map((i) => [i.participantId, i.player.puuid]));

export function toLcuParticipantRows(
  game: LcuGame,
  playerIdByPuuid: Map<string, string>,
  championName: Map<number, string>
): Prisma.MatchParticipantCreateManyInput[] {
  const matchId = lcuMatchId(game);
  const puuids = participantPuuids(game);

  return game.participants.flatMap((p) => {

    const puuid = puuids.get(p.participantId);
    const playerId = puuid && playerIdByPuuid.get(puuid);
    if (!playerId) return [];

    const s = p.stats;

    return [{
      matchId,
      playerId,
      championId: p.championId,
      championName: championName.get(p.championId) ?? `Champion${p.championId}`,
      teamId: p.teamId,
      teamPosition: null,
      win: s.win,
      kills: s.kills,
      deaths: s.deaths,
      assists: s.assists,
      cs: s.totalMinionsKilled + s.neutralMinionsKilled,
      damageToChampions: s.totalDamageDealtToChampions,
      visionScore: s.visionScore,
      goldEarned: s.goldEarned,
      goldSpent: s.goldSpent,
      wardsPlaced: s.wardsPlaced,
      turretKills: s.turretKills,
      pentaKills: s.pentaKills,
      augments: AUGMENT_SLOTS.map((n) => s[`playerAugment${n}`]).filter((id) => id > 0),
    }];
  });

}