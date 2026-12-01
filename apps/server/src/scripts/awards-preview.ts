import { NestFactory } from '@nestjs/core';
import { CoreModule } from '../core.module';
import { WEEK_MS, weekStartOf } from '../awards/award-week';
import { AwardsService } from '../awards/awards.service';
import { ALL_AWARDS } from '../awards/calculators';
import { PrismaService } from '../prisma/prisma.service';

async function main() {
  const weeksAgo = Number(process.argv[2] ?? 0);
  if (!Number.isInteger(weeksAgo) || weeksAgo < 0) {
    console.error('Uso: pnpm --filter server awards:preview [semanasAtrás]   (0 = esta semana)');
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(CoreModule, {
    logger: ['error', 'warn'],
  });
  try {
    const weekStart = new Date(weekStartOf(new Date()).getTime() - weeksAgo * WEEK_MS);
    const { eligible, winners } = await app.get(AwardsService).computeWeek(weekStart);

    const players = await app.get(PrismaService).player.findMany({
      where: { id: { in: winners.map((w) => w.playerId) } },
      select: { id: true, gameName: true, tagLine: true },
    });
    const names = new Map(players.map((p) => [p.id, `${p.gameName}#${p.tagLine}`]));

    const label = weekStart.toLocaleDateString('es-MX', {
      timeZone: 'America/Monterrey',
      dateStyle: 'long',
    });
    console.log(`Semana del ${label} · ${eligible} jugador(es) con 3+ partidas (vista previa, no se guarda)\n`);

    for (const award of ALL_AWARDS) {
      const awardWinners = winners.filter((w) => w.awardKey === award.key);
      if (awardWinners.length === 0) {
        console.log(`${award.title}: No hubo ganador`);
        continue;
      }
      const who = awardWinners.map((w) => `${names.get(w.playerId)} (${w.games} partidas)`).join(' y ');
      console.log(`${award.title}: ${who} · ${award.describe(awardWinners[0].value)}`);
    }
  } finally {
    await app.close();
  }
}

void main();