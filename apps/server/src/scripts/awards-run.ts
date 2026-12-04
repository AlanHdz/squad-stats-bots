import { NestFactory } from '@nestjs/core';
import { WEEK_MS, previousWeekStart } from '../awards/award-week';
import { AwardsService } from '../awards/awards.service';
import { CoreModule } from '../core.module';
import { PrismaService } from '../prisma/prisma.service';

async function main() {
  const weeksAgo = Number(process.argv[2] ?? 1);
  if (!Number.isInteger(weeksAgo) || weeksAgo < 1) {
    console.error('Uso: pnpm --filter server awards:run [semanasAtrás]   (1 = la semana pasada)');
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(CoreModule, {
    logger: ['error', 'warn'],
  });
  try {
    const weekStart = new Date(previousWeekStart(new Date()).getTime() - (weeksAgo - 1) * WEEK_MS);
    const guilds = await app.get(PrismaService).guild.findMany({ select: { id: true, name: true } });

    for (const guild of guilds) {
      const { winners, eligible } = await app.get(AwardsService).runWeek(guild.id, weekStart);
      console.log(`${guild.name ?? guild.id}: ${winners.length} ganador(es), ${eligible} elegible(s)`);
    }
  } finally {
    await app.close();
  }
}

void main();