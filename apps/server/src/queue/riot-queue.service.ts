import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Queue, QueueEvents } from 'bullmq';
import { AccountByRiotData, BACKFILL_PRIORITY, BACKFILL_SINCE_SEC, BackfillPageData, backFillPageJobId, RIOT_QUEUE, RiotJob, SummonerByPuuidData } from "./riot-jobs";
import { AccountDto, SummonetDto } from "../riot/riot.types";

@Injectable()
export class RiotQueueService implements OnModuleInit, OnModuleDestroy {
  private events: QueueEvents;

  constructor(@InjectQueue(RIOT_QUEUE) private readonly queue: Queue) {}

  async onModuleInit() {
    this.events = new QueueEvents(RIOT_QUEUE, { connection: this.queue.opts.connection });
    await this.events.waitUntilReady();
  }

  async onModuleDestroy() {
    await this.events.close();
  }

  async lookupAccount(gameName: string, tagLine: string): Promise<AccountDto | null> {
    return this.run<AccountDto | null>(RiotJob.AccountByRiotId, {
      gameName,
      tagLine
    } satisfies AccountByRiotData);
  }
  
  getSummoner(puuid: string) {
    return this.run<SummonetDto | null>(RiotJob.SummonerByPuuid, { puuid } satisfies SummonerByPuuidData);
  }

  async enqueueBackfill(playerId: string) {
    const page: BackfillPageData = {
      playerId,
      startTime: BACKFILL_SINCE_SEC,
      endTime: Math.floor(Date.now() / 1000),
      start: 0
    };

    await this.queue.add(RiotJob.BackfillPage, page, {
      jobId: backFillPageJobId(page),
      priority: BACKFILL_PRIORITY
    })
  }

  private async run<T>(name: string, data: object): Promise<T> {
    const job = await this.queue.add(name, data, { attempts: 2 });
    return (await job.waitUntilFinished(this.events, 30_000)) as T;
  }

}