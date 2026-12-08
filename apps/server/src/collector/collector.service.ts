import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DataDragonService } from '../ddragon/ddragon.service';
import { matchCategory } from '../sync/match-category';
import type { LcuGame, MatchUpload, PresenceUpload } from './lcu-game.schema';
import { isRemake, lcuMatchId, shouldStore, toLcuParticipantRows } from './lcu-match';

interface KnownPlayer {
  id: string;
  gameName: string;
  tagLine: string;
  lcuPuuid: string | null;
}

const sameRiotId = (a: { gameName: string; tagLine: string }, b: { gameName: string; tagLine: string }) =>
  a.gameName.toLowerCase() === b.gameName.toLowerCase() && a.tagLine.toLowerCase() === b.tagLine.toLowerCase();

@Injectable()
export class CollectorService {
  private readonly logger = new Logger(CollectorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ddragon: DataDragonService,
  ) {}

  async ingestMatch(installId: string, { puuid, game }: MatchUpload) {
    if (!game.participantIdentities.some((i) => i.player.puuid === puuid)) {
      throw new BadRequestException('Ese puuid no jugó esta partida');
    }

    const players = await this.resolvePlayers(game);
    const uploader = players.get(puuid);
    if (!uploader) throw new ForbiddenException('Esta cuenta de LoL no está registrada en el bot');

    await this.authorizeDevice(installId, uploader);
    await this.bindLcuPuuids(players);

    const matchId = lcuMatchId(game);
    if (!shouldStore(game)) return { matchId, stored: false };

    const category = matchCategory(game);
    const remake = isRemake(game);

    const playerIdByLcuPuuid = remake
      ? new Map<string, string>()
      : new Map([...players].map(([lcuPuuid, player]) => [lcuPuuid, player.id]));
    const championNames = await this.ddragon.championNames().catch(() => new Map<number, string>());
    const rows = toLcuParticipantRows(game, playerIdByLcuPuuid, championNames);

    await this.prisma.$transaction([
      this.prisma.match.upsert({
        where: { id: matchId },
        create: {
          id: matchId,
          queueId: game.queueId,
          gameMode: game.gameMode,
          category,
          gameStartAt: new Date(game.gameCreation),
          durationSec: game.gameDuration,
          gameVersion: game.gameVersion,
          remake,
          source: 'LCU',
          raw: game as Prisma.InputJsonValue,
        },
        update: {},
      }),
      this.prisma.matchParticipant.createMany({ data: rows, skipDuplicates: true }),
    ]);

    this.logger.log(
      `${matchId} · ${category}${remake ? ' · remake' : ''} · ${rows.length} amigo(s) · subida por ${uploader.gameName}`,
    );
    return { matchId, stored: true };
  }

  async presence(installId: string, presence: PresenceUpload) {
    // Solo reconoce a quien ya subió al menos una partida (así se aprende su lcuPuuid).
    const player = await this.prisma.player.findUnique({
      where: { lcuPuuid: presence.puuid },
      select: { id: true, gameName: true, tagLine: true, lcuPuuid: true },
    });
    if (!player) throw new ForbiddenException('Esta cuenta de LoL no está registrada en el bot');
    await this.authorizeDevice(installId, player);
  }

  // puuid del LCU -> jugador registrado. Primero por lcuPuuid; si no, por Riot ID.
  private async resolvePlayers(game: LcuGame) {
    const identities = game.participantIdentities
      .map((i) => i.player)
      .filter((p) => p.puuid && p.gameName && p.tagLine);

    const candidates = await this.prisma.player.findMany({
      where: {
        OR: [
          { lcuPuuid: { in: identities.map((p) => p.puuid) } },
          ...identities.map((p) => ({
            lcuPuuid: null,
            gameName: { equals: p.gameName, mode: 'insensitive' as const },
            tagLine: { equals: p.tagLine, mode: 'insensitive' as const },
          })),
        ],
      },
      select: { id: true, gameName: true, tagLine: true, lcuPuuid: true },
    });

    const byLcuPuuid = new Map<string, KnownPlayer>();
    for (const identity of identities) {
      const player =
        candidates.find((c) => c.lcuPuuid === identity.puuid) ??
        candidates.find((c) => c.lcuPuuid === null && sameRiotId(c, identity));
      if (player) byLcuPuuid.set(identity.puuid, player);
    }
    return byLcuPuuid;
  }

  // Guarda el lcuPuuid de los que encontramos por Riot ID.
  private async bindLcuPuuids(players: Map<string, KnownPlayer>) {
    for (const [lcuPuuid, player] of players) {
      if (player.lcuPuuid) continue;
      await this.prisma.player.update({ where: { id: player.id }, data: { lcuPuuid } });
      player.lcuPuuid = lcuPuuid;
      this.logger.log(`Ligué el puuid del cliente de ${player.gameName}#${player.tagLine}`);
    }
  }

  // Liga installId -> jugador la primera vez; después solo deja pasar a ese mismo jugador.
  private async authorizeDevice(installId: string, player: KnownPlayer) {
    const device = await this.prisma.collectorDevice.upsert({
      where: { installId },
      create: { installId, playerId: player.id },
      update: { lastSeenAt: new Date() },
    });

    if (device.revokedAt || device.playerId !== player.id) {
      throw new ForbiddenException('Este dispositivo no puede subir partidas de esta cuenta');
    }

    const isNew = device.firstSeenAt.getTime() === device.lastSeenAt.getTime();
    if (isNew) {
      const others = await this.prisma.collectorDevice.count({
        where: { playerId: player.id, revokedAt: null, installId: { not: installId } },
      });
      if (others > 0) {
        this.logger.warn(`${player.gameName}#${player.tagLine} registró otro dispositivo (${others + 1} activos)`);
      }
    }
  }
}