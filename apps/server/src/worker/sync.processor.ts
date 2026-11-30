import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import { MatchIdsData, RIOT_QUEUE, RiotJob, SYNC_QUEUE, SyncJob } from "../queue/riot-jobs";
import { Logger, OnApplicationBootstrap } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { Job, Queue, UnrecoverableError } from "bullmq";


const SYNC_EVERY_MS = 10 * 60 * 1000;

@Processor(SYNC_QUEUE)
export class SyncProcessor extends WorkerHost implements OnApplicationBootstrap {
  private readonly logger = new Logger(SyncProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(SYNC_QUEUE) private readonly syncQueue: Queue,
    @InjectQueue(RIOT_QUEUE) private readonly riotQueue: Queue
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
      default:
        throw new UnrecoverableError(`Job desconocido: ${job.name}`);
    }
  }

}