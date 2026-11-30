import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { RiotClient } from "../riot/riot.client";
import { InjectQueue } from "@nestjs/bullmq";
import { FetchMatchData, RIOT_QUEUE, RiotJob } from "../queue/riot-jobs";
import { Queue } from "bullmq";
import { MatchDto, MatchParticipantDto } from "../riot/riot.types";
import { ALLOWED_QUEUE_IDS } from "./game-queues";
import { innerFrom } from "rxjs/internal/observable/innerFrom";
import { Prisma } from "../generated/prisma/client";

const SYNC_OVERLAP_MS = 2 * 60 * 60 * 1000;

const FIRST_SYNC_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class SyncService {

  private readonly logger = new Logger(SyncService.name);


  constructor(
    private readonly prisma: PrismaService,
    private readonly riot: RiotClient,
    @InjectQueue(RIOT_QUEUE) private readonly riotQueue: Queue
  ) {}

  // Request IDs de partidas recientes de un jugador; en cola las que faltan.
  async syncPlayer(playerId: string) {

    const player = await this.prisma.player.findUnique({ where: { id: playerId } });
    if (!player) return { skipped: 'player-not-found' };

    const syncedAt = new Date();
    const matchIds = await this.riot.getMatchIds(player.puuid, {
      startTime: this.getSyncStartTime(player.lastSyncedAt)
    });

    const { toFetch, toLink } = await this.classifyMatchIds(player.id, matchIds);

    for (const matchId of toLink) {
      await this.relinkFromRaw(matchId);
    }

    await this.riotQueue.addBulk(
      toFetch.map((matchId) => ({
        name: RiotJob.FetchMatch,
        data: { matchId } satisfies FetchMatchData,
        opts: { jobId: `fetch-match_${matchId}` }
      }))
    );

    await this.prisma.player.update({
      where: { id: player.id },
       data: { lastSyncedAt: syncedAt }
    });

    return { found: matchIds.length, fetch: toFetch.length, link: toLink.length };
  }

  // Request detalle de una partida, guarda la partida
  async fetchMatch(matchId: string) {
    const match = await this.riot.getMatch(matchId);
    if (!match) return { skipped: 'match-not-found' };
    await this.saveMatch(match);
    return { saved: matchId }
  }

  // Guarda la partida y los participantes registrados.
  async saveMatch(match: MatchDto) {

    const { metadata, info } = match;
    const remake = info.participants.some((p) => p.gameEndedInEarlySurrender);
    const counts = ALLOWED_QUEUE_IDS.has(info.queueId) && !remake;

    const players = counts ? await this.prisma.player.findMany({
      where: { puuid: { in: metadata.participants } },
      select: { id: true, puuid: true }
    }) : [];

    const rows = players.flatMap((player) => {
      const p = info.participants.find((x) => x.puuid === player.puuid);
      return p ? [toParticipantRow(metadata.matchId, player.id, p)] : [];
    });

    await this.prisma.$transaction([
      this.prisma.match.upsert({
        where: { id: metadata.matchId },
        create: {
          id: metadata.matchId,
          queueId: info.queueId,
          gameStartAt: new Date(info.gameStartTimestamp),
          durationSec: info.gameDuration,
          gameVersion: info.gameVersion,
          remake,
          raw: match as unknown as Prisma.InputJsonValue
        },
        update: {}
      }),
      this.prisma.matchParticipant.createMany({ data: rows, skipDuplicates: true })
    ]);

    this.logger.log(`${metadata.matchId} · cola ${info.queueId}${remake ? ' · remake' : ''} · ${rows.length} amigo(s)`)

  }

  //Segundos desde cual pedir partidas
  private getSyncStartTime(lastSyncedAt: Date | null) {
    const from = lastSyncedAt ? lastSyncedAt.getTime() - SYNC_OVERLAP_MS : Date.now() - FIRST_SYNC_WINDOW_MS;
    return Math.floor(from / 1000);
  }

  // toFetch: partidas que no tenemos -> pedirlas a Riot
  // toLink: partidas que ya tenemos pero sin este jugador -> ligarlo desde el JSON guardado.
  private async classifyMatchIds(playerId: string, matchIds: string[]) {
    if (matchIds.length === 0) return { toFetch: [], toLink: [] };

    const existing = await this.prisma.match.findMany({
      where: { id: { in: matchIds } },
      select: {
        id: true,
        participants: { where: { playerId }, select: { id: true } }
      }
    });

    const existingIds = new Set(existing.map((m) => m.id));

    return {
      toFetch: matchIds.filter((id) => !existingIds.has(id)),
      toLink: existing.filter((m) => m.participants.length === 0).map((m) => m.id)
    };
  }

  private async relinkFromRaw(matchId: string) {
    const { raw } = await this.prisma.match.findUniqueOrThrow({
      where: { id: matchId },
      select: { raw: true }
    });
    await this.saveMatch(raw as unknown as MatchDto)
  }

}

function toParticipantRow(matchId: string, playerId: string, p: MatchParticipantDto): Prisma.MatchParticipantCreateManyInput {
  return {
    matchId,
    playerId,
    championId: p.championId,
    championName: p.championName,
    teamId: p.teamId,
    teamPosition: p.teamPosition || null,
    win: p.win,
    kills: p.kills,
    deaths: p.deaths,
    assists: p.assists,
    cs: p.totalMinionsKilled + p.neutralMinionsKilled,
    damageToChampions: p.totalDamageDealtToChampions,
    visionScore: p.visionScore,
    goldEarned: p.goldEarned,
    pentaKills: p.pentaKills
  }
}