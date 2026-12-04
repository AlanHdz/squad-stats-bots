import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import { DISCORD_QUEUE, DiscordJob, MatchIdsData, publisAwardsJobId, PublishAwardsData, RIOT_QUEUE, RiotJob, SYNC_QUEUE, SyncJob } from "../queue/riot-jobs";
import { Logger, OnApplicationBootstrap } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { Job, Queue, UnrecoverableError } from "bullmq";
import { AwardsService } from "../awards/awards.service";
import { previousWeekStart } from "../awards/award-week";

const SYNC_EVERY_MS = 10 * 60 * 1000;

const WEEKKLY_AWARDS_CRON = '0 10 * * 1';
const TIMEZONE = 'America/Monterrey';

@Processor(SYNC_QUEUE)
export class SyncProcessor extends WorkerHost implements OnApplicationBootstrap {
  private readonly logger = new Logger(SyncProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly awards: AwardsService,
    @InjectQueue(SYNC_QUEUE) private readonly syncQueue: Queue,
    @InjectQueue(RIOT_QUEUE) private readonly riotQueue: Queue,
    @InjectQueue(DISCORD_QUEUE) private readonly discordQueue: Queue
  ) {
    super();
  }

  async onApplicationBootstrap() {
    await this.syncQueue.upsertJobScheduler(
      'sync-all-every-10m',
      { every: SYNC_EVERY_MS },
      { name: SyncJob.SyncAll }
    );
    this.logger.log('Scheduler de sync registrado (cada 10 min)');

    const next = await this.syncQueue.upsertJobScheduler(
      'weekly-awards',
      { pattern: WEEKKLY_AWARDS_CRON, tz: TIMEZONE },
      { name: SyncJob.WeeklyAwards }
    );
    const nextRun = new Date(next.timestamp + (next.opts.delay ?? 0));
    this.logger.log(`Premios semanales programados; proxima vez: ${nextRun.toLocaleString('es-MX', { timeZone: TIMEZONE })}`);

  }

  async process(job: Job): Promise<unknown> {
    switch(job.name) {
      case SyncJob.SyncAll: {
        const players = await this.prisma.player.findMany({ select: { id: true } });
        await this.riotQueue.addBulk(
          players.map((p) => ({
            name: RiotJob.MatchIds,
            data: { playerId: p.id } satisfies MatchIdsData,
            opts: { deduplication: { id: `match-ids_${p.id}` } }
          }))
        );
        return { players: players.length }
      }
      case SyncJob.WeeklyAwards: {
        const weekStart = previousWeekStart(new Date());
        const guilds = await this.prisma.guild.findMany({ select: { id: true } });
        
        for (const guild of guilds) {
          await this.awards.runWeek(guild.id, weekStart);
          await this.discordQueue.add(
            DiscordJob.PublishWeeklyAwards,
            { guildId: guild.id, weekStartMs: weekStart.getTime() } satisfies PublishAwardsData,
            { jobId: publisAwardsJobId(guild.id, weekStart) }
          );
        }

        return { weekStart, guilds: guilds.length };

      }
      default:
        throw new UnrecoverableError(`Job desconocido: ${job.name}`);
    }
  }

}