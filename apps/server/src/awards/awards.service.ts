import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { weekEndOf } from "./award-week";
import { AwardGame, PlayerWeek } from "./award.types";
import { ALL_AWARDS } from "./calculators";
import { pickWinners } from "./pick-winners";

const MIN_GAMES_PER_WEEK = 3;

@Injectable()
export class AwardsService {
  private readonly logger = new Logger(AwardsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async computeWeek(guildId: string, weekStart: Date) {
    const rows = await this.prisma.matchParticipant.findMany({
      where: {
        player: { guilds: { some: { guildId } } },
        match: { 
          gameStartAt: { gte: weekStart, lt: weekEndOf(weekStart) },
          category: { not: 'CUSTOM' }
        }
      },
      include: {
        match: { select: { gameStartAt: true, durationSec: true } }
      },
      orderBy: { match: { gameStartAt: 'asc' } }
    });

    const gamesByPlayer = new Map<string, AwardGame[]>();

    for (const row of rows) {
      const games = gamesByPlayer.get(row.playerId) ?? [];
      games.push({
        matchId: row.matchId,
        gameStartAt: row.match.gameStartAt,
        durationSec: row.match.durationSec,
        win: row.win,
        kills: row.kills,
        deaths: row.deaths,
        assists: row.assists,
        damageToChampions: row.damageToChampions,
        visionScore: row.visionScore,
        championName: row.championName
      });
      gamesByPlayer.set(row.playerId, games);
    }

    const players: PlayerWeek[] = [...gamesByPlayer].map(([playerId, games]) => ({ playerId, games }))
      .filter((p) => p.games.length >= MIN_GAMES_PER_WEEK);

      const winners = ALL_AWARDS.flatMap((award) => pickWinners(award, players));

      return { weekStart, eligible: players.length, winners }
  }

  async runWeek(guildId: string, weekStart: Date) {
    const result = await this.computeWeek(guildId, weekStart);

    await this.prisma.$transaction([
      this.prisma.weeklyAward.deleteMany({ where: { guildId, weekStart } }),
      this.prisma.weeklyAward.createMany({
        data: result.winners.map((w) => ({ guildId, weekStart, ...w }))
      })
    ]);

    this.logger.log(`Premios de la semana ${weekStart.toISOString()}: ` + 
     `${result.winners.length} ganador(es), ${result.eligible} jugador(es) elegibles`);
    return result;
  }


}