import { getQueueToken } from '@nestjs/bullmq';
import { NestFactory } from '@nestjs/core';
import { Queue } from 'bullmq';
import { WEEK_MS, previousWeekStart } from '../awards/award-week';
import { CoreModule } from '../core.module';
import { PrismaService } from '../prisma/prisma.service';
import { DISCORD_QUEUE, DiscordJob, type PublishAwardsData } from '../queue/riot-jobs';

async function main() {
  const weeksAgo = Number(process.argv[2] ?? 1);
  if (!Number.isInteger(weeksAgo) || weeksAgo < 1) {
    console.error('Uso: pnpm --filter server awards:publish [semanasAtrás]   (1 = la semana pasada)');
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(CoreModule, {
    logger: ['error', 'warn'],
  });
  try {
    const weekStart = new Date(previousWeekStart(new Date()).getTime() - (weeksAgo - 1) * WEEK_MS);
    const guilds = await app.get(PrismaService).guild.findMany({ select: { id: true } });
    const queue = app.get<Queue>(getQueueToken(DISCORD_QUEUE));

    // Sin jobId fijo: desde aquí sí se permite volver a publicar a propósito.
    for (const guild of guilds) {
      await queue.add(DiscordJob.PublishWeeklyAwards, {
        guildId: guild.id,
        weekStartMs: weekStart.getTime(),
      } satisfies PublishAwardsData);
    }

    console.log(`Encolado para ${guilds.length} grupo(s). El servidor lo publica en cuanto lo tome.`);
  } finally {
    await app.close();
  }
}

void main();