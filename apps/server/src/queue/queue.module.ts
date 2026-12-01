import { BullModule } from '@nestjs/bullmq';
import { Module } from "@nestjs/common";
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema';
import { DISCORD_QUEUE, RIOT_QUEUE, SYNC_QUEUE } from './riot-jobs';
import { RiotQueueService } from './riot-queue.service';

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        connection: { url: config.get('REDIS_URL', { infer: true }) },
      }),
    }),
    BullModule.registerQueue(
      {
        name: RIOT_QUEUE,
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: 'exponential', delay: 5_000 },
          removeOnComplete: { age: 60 * 60, count: 1_000 },
          removeOnFail: { age: 7 * 24 * 60 * 60 }
        }
      },
      {
        name: SYNC_QUEUE,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 10_000 },
          removeOnComplete: { count: 100 },
          removeOnFail: { age: 7 * 24 * 60 * 60 }
        }
      },
      {
        name: DISCORD_QUEUE,
        defaultJobOptions: {
          attempts: 5,
          backoff: { type: 'exponential', delay: 10_000 },
          removeOnComplete: { age: 30 * 24 * 60 * 60 },
          removeOnFail: { age: 30 * 24 * 60 * 60 }
        }
      }
    )
  ],
  providers: [RiotQueueService],
  exports: [BullModule, RiotQueueService]
})
export class QueueModule {}