import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { PlayersService } from '../players/players.service';

async function main() {
  const [riotId, discordId] = process.argv.slice(2);
  if (!riotId || !discordId) {
    console.error('Uso: pnpm --filter server verify:start "Nombre#TAG" <discordId>');
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const challenge = await app.get(PlayersService).startVerification(discordId, riotId);

    const versions = (await (
      await fetch('https://ddragon.leagueoflegends.com/api/versions.json')
    ).json()) as string[];
    const iconUrl = `https://ddragon.leagueoflegends.com/cdn/${versions[0]}/img/profileicon/${challenge.iconId}.png`;

    console.log(`Cuenta: ${challenge.gameName}#${challenge.tagLine}`);
    console.log(`Cambia tu ícono de perfil al #${challenge.iconId}: ${iconUrl}`);
    console.log(`Tienes hasta las ${challenge.expiresAt.toLocaleTimeString()}`);
  } finally {
    await app.close();
  }
}

void main();