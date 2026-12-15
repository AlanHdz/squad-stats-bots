import { IS_RELEASE } from './config.ts';
import { currentSummoner, gameflowSession } from './lcu/history.ts';
import { findClient, Lcu } from './lcu/lcu.ts';
import { Api } from './server/api.ts';
import { Uploader } from './server/uploader.ts';
import { Verifier } from './server/verifier.ts';
import { install, isInstalledCopy, launchInstalled, registerAutostart, uninstall } from './system/install.ts';
import { log } from './system/log.ts';
import { acquireSingleInstance } from './system/single-instance.ts';
import { loadState, saveState } from './system/store.ts';

const CATCH_UP_BACKOFF_MS = [30_000, 60_000, 2 * 60_000, 5 * 60_000];
const ACTIVE_POLL_MS = 5_000;
const IDLE_POLL_MS = 15_000;
const POST_GAME_WINDOW_MS = 10 * 60_000;

const state = await loadState();

if (process.argv.includes('--uninstall')) {
  await uninstall();
  process.exit(0);
}

const lock = await acquireSingleInstance();
if (!lock) {
  log.info('Ya hay un collector corriendo; salgo.');
  process.exit(0);
}

if (IS_RELEASE) {
  if (!isInstalledCopy()) {
    // Primera vez (o versión nueva descargada): copiarse, registrar autoarranque y relanzar.
    await install();
    lock.close();
    launchInstalled();
    process.exit(0);
  }
  await registerAutostart();
}

await saveState(state);
const api = new Api(state.installId);
const verifier = new Verifier(api, state);
const uploader = new Uploader(api, state, verifier);

let session: {
  port: number;
  puuid: string;
  caughtUp: boolean;
  nextCatchUpAt: number;
  catchUpFailures: number;
} | null = null;
let lastPhase = 'None';
let inGameId: number | null = null;
let postGame: { gameId: number; since: number } | null = null;

async function tick() {
  const credentials = await findClient();
  if (!credentials) {
    if (session) log.info('Cliente cerrado');
    session = null;
    return;
  }

  const lcu = new Lcu(credentials);
  const me = await currentSummoner(lcu);
  if (!me) return; //cliente abierto pero sin sesión

  if (session?.port !== credentials.port || session.puuid !== me.puuid) {
    session = { port: credentials.port, puuid: me.puuid, caughtUp: false, nextCatchUpAt: 0, catchUpFailures: 0 };
    lastPhase = 'None';
    log.info(`Conectado como ${me.gameName}#${me.tagLine}`);
  }

  if (!(await verifier.ensure(lcu, me))) return;

  if (!session.caughtUp && Date.now() >= session.nextCatchUpAt) {
    try {
      session.caughtUp = await uploader.catchUp(lcu, me.puuid);
    } catch (err) {
      log.warn(`No pude leer el historial: ${(err as Error).message}`);
    }
    if (!session.caughtUp) {
      const step = Math.min(session.catchUpFailures, CATCH_UP_BACKOFF_MS.length - 1);
      const delay = CATCH_UP_BACKOFF_MS[step]!;
      session.catchUpFailures++;
      session.nextCatchUpAt = Date.now() + delay;
      log.info(`Reintento la puesta al día en ${delay / 1000} s`);
    }
  }

  const flow = await gameflowSession(lcu);
  const phase = flow?.phase ?? 'None';

  if (phase === 'InProgress' && flow?.gameData?.gameId) {
    inGameId = flow.gameData.gameId;
  }

  if (phase !== lastPhase) {
    log.info(`Fase: ${lastPhase} → ${phase}`);
    if (lastPhase === 'InProgress' && inGameId) {
      postGame = { gameId: inGameId, since: Date.now() };
      inGameId = null;
    }
    lastPhase = phase;
    api.postPresence({
      puuid: me.puuid,
      phase,
      queueId: flow?.gameData?.queue?.id ?? null,
      gameMode: flow?.gameData?.queue?.gameMode ?? null,
      gameId: flow?.gameData?.gameId ?? null,
    }).catch(() => {});
  }

  if (postGame) {
    const outcome = await uploader.uploadGame(lcu, me.puuid, postGame.gameId);
    if (outcome === 'done' || Date.now() - postGame.since > POST_GAME_WINDOW_MS) {
      postGame = null;
    }
  }
}

process.on('unhandledRejection', (err) => log.error(`Sin manejar: ${String(err)}`));
log.info(`Collector iniciado · installId ${state.installId}`);

while (true) {
  try {
    await tick();
  } catch (err) {
    //el cliente se está abriendo/cerrando y rechaza la conexión. Seguimos.
    log.warn((err as Error).message);
  }
  await new Promise((resolve) => setTimeout(resolve, session ? ACTIVE_POLL_MS : IDLE_POLL_MS));
}