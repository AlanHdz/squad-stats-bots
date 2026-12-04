import { NestFactory } from '@nestjs/core';
import { CoreModule } from '../core.module';
import { PlayersService } from '../players/players.service';

async function main() {
  const [riotId, discordId, guildId] = process.argv.slice(2);
  if (!riotId || !discordId || !guildId) {
    console.error('Uso: pnpm --filter server player:add "Nombre#TAG" <discordId>');
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(CoreModule, {
    logger: ['error', 'warn'],
  });
  try {
    const player = await app.get(PlayersService).adminRegister(discordId, riotId, guildId);
    console.log('Registrado SIN verificación (admin):', player);
  } finally {
    await app.close();
  }
}

void main();