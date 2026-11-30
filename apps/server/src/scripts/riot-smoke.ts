import { NestFactory } from "@nestjs/core";
import { AppModule } from "../app.module";
import { RiotClient } from "../riot/riot.client";


async function main() {
  const riotId = process.argv[2];
  if (!riotId?.includes('#')) {
    console.error('Uso pnpm riot:smoke "Nombre#TAG"');
    process.exit(1)
  }
  const [gameName, tagLine] = riotId.split("#");

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn']
  });
  const riot = app.get(RiotClient);

  const account = await riot.getAccountByRiotId(gameName, tagLine);
  if (!account) {
    console.log(`No existe la cuenta ${riotId}`);
    return app.close();
  }
  console.log('PUUID:', account.puuid);

  const ids = await riot.getMatchIds(account.puuid, { count: 5 });
  console.log('Ultimas partidas: ', ids);

  if (ids[0]) {
    const match = await riot.getMatch(ids[0]);
    const me = match?.info.participants.find(p => p.puuid === account.puuid);
    if (match && me) {
      console.log(
        `Cola ${match.info.queueId} · ${me.championName} · ${me.kills}/${me.deaths}/${me.assists} · ` +
        `CS ${me.totalMinionsKilled + me.neutralMinionsKilled} · ${me.win ? 'Victoria' : 'Derrota'}` +
        (me.gameEndedInEarlySurrender ? ' (remake)' : ''),
      );
    }
  }

  const live = await riot.getActiveGame(account.puuid);
  console.log(live ? `En partida ahora (gameId ${live.gameId})` : 'No esta en partida');

  await app.close();

}

void main();