import { NestFactory } from '@nestjs/core';
import { WEEK_MS, weekStartOf } from '../awards/award-week';
import { AwardsService } from '../awards/awards.service';
import { ALL_AWARDS } from '../awards/calculators';
import { CoreModule } from '../core.module';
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
    const prisma = app.get(PrismaService);
    const weekStart = new Date(weekStartOf(new Date()).getTime() - weeksAgo * WEEK_MS);
    const label = weekStart.toLocaleDateString('es-MX', { timeZone: 'America/Monterrey', dateStyle: 'long' });
    const guilds = await prisma.guild.findMany({ select: { id: true, name: true } });

    for (const guild of guilds) {
      const { eligible, winners } = await app.get(AwardsService).computeWeek(guild.id, weekStart);

      const players = await prisma.player.findMany({
        where: { id: { in: winners.map((w) => w.playerId) } },
        select: { id: true, gameName: true, tagLine: true },
      });
      const names = new Map(players.map((p) => [p.id, `${p.gameName}#${p.tagLine}`]));

      console.log(`\n=== ${guild.name ?? guild.id} · semana del ${label} · ${eligible} con 3+ partidas (no se guarda) ===`);

      for (const award of ALL_AWARDS) {
        const awardWinners = winners.filter((w) => w.awardKey === award.key);
        if (awardWinners.length === 0) {
          console.log(`${award.title}: No hubo ganador`);
          continue;
        }
        const who = awardWinners.map((w) => `${names.get(w.playerId)} (${w.games} partidas)`).join(' y ');
        console.log(`${award.title}: ${who} · ${award.describe(awardWinners[0].value)}`);
      }
    }
  } finally {
    await app.close();
  }
}

void main();