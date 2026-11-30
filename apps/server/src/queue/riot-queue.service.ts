import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Queue, QueueEvents } from 'bullmq';
import { AccountByRiotData, RIOT_QUEUE, RiotJob } from "./riot-jobs";
import { AccountDto } from "../riot/riot.types";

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
    const data: AccountByRiotData = { gameName, tagLine };
    const job = await this.queue.add(
      RiotJob.AccountByRiotId, data, { attempts: 2 }
    );
    return job.waitUntilFinished(this.events, 30_000);
  }
  

}