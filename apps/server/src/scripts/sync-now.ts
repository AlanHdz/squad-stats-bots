import { getQueueToken } from '@nestjs/bullmq';
import { NestFactory } from '@nestjs/core';
import { Queue } from 'bullmq';
import { AppModule } from '../app.module';
import { SYNC_QUEUE, SyncJob } from '../queue/riot-jobs';

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const queue = app.get<Queue>(getQueueToken(SYNC_QUEUE));
    await queue.add(SyncJob.SyncAll, {});
    console.log('sync-all encolado; mira los logs del worker');
  } finally {
    await app.close();
  }
}

void main();