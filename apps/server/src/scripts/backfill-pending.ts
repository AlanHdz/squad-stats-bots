import { NestFactory } from '@nestjs/core';
import { CoreModule } from '../core.module';
import { PrismaService } from '../prisma/prisma.service';
import { RiotQueueService } from '../queue/riot-queue.service';

async function main() {
  const app = await NestFactory.createApplicationContext(CoreModule, {
    logger: ['error', 'warn'],
  });
  try {
    const players = await app.get(PrismaService).player.findMany({
      where: { backfillDone: false },
      select: { id: true, gameName: true, tagLine: true },
    });

    if (players.length === 0) {
      console.log('Nadie pendiente de backfill.');
      return;
    }

    const riotQueue = app.get(RiotQueueService);
    for (const p of players) {
      await riotQueue.enqueueBackfill(p.id);
      console.log(`Backfill encolado: ${p.gameName}#${p.tagLine}`);
    }
    console.log('Mira los logs del worker.');
  } finally {
    await app.close();
  }
}

void main();