import { NestFactory } from '@nestjs/core';
import { CoreModule } from '../core.module';
import { WEEK_MS, previousWeekStart } from '../awards/award-week';
import { AwardsService } from '../awards/awards.service';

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
    const { winners, eligible } = await app.get(AwardsService).runWeek(weekStart);

    const label = weekStart.toLocaleDateString('es-MX', {
      timeZone: 'America/Monterrey',
      dateStyle: 'long',
    });
    console.log(`Semana del ${label}: ${winners.length} ganador(es) guardados, ${eligible} elegible(s)`);
  } finally {
    await app.close();
  }
}

void main();