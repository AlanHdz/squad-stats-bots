import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { PlayersService } from '../players/players.service';

async function main() {
  const [discordId] = process.argv.slice(2);
  if (!discordId) {
    console.error('Uso: pnpm --filter server verify:confirm <discordId>');
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const result = await app.get(PlayersService).confirmVerification(discordId);

    if (result.verified) {
      console.log(`✅ Verificado: ${result.player.gameName}#${result.player.tagLine}`);
    } else {
      console.log(
        `❌ Tu ícono actual es #${result.currentIconId}, se esperaba #${result.expectedIconId}. ` +
          `Intentos restantes: ${result.attemptsLeft}`,
      );
    }
  } finally {
    await app.close();
  }
}

void main();