import { execFile, spawn } from "node:child_process";
import { homedir } from "node:os";
import { promisify } from "node:util";
import { join, resolve } from "node:path";
import { STATE_DIR } from "./store.ts";
import { chmod, copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { log } from "./log.ts";

const run = promisify(execFile);
const isWindows = process.platform === 'win32';

const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const RUN_VALUE = 'SquadStats';
const MAC_LABEL = 'com.squadstats.collector';
const PLIST_PATH = join(homedir(), 'Library', 'LaunchAgents', `${MAC_LABEL}.plist`);

export const INSTALL_PATH = join(STATE_DIR, isWindows ? 'SquadStats.exe' : 'squad-stats');

export const isInstalledCopy = () => resolve(process.execPath).toLowerCase() === resolve(INSTALL_PATH).toLowerCase();

export async function install() {
  await mkdir(STATE_DIR, { recursive: true });
  await copyFile(process.execPath, INSTALL_PATH);
  if (!isWindows) await chmod(INSTALL_PATH, 0o755);
  await registerAutostart();
  log.info(`Instalado en ${INSTALL_PATH}`);
}

export function launchInstalled() {
  spawn(INSTALL_PATH, [], { detached: true, stdio: 'ignore' }).unref();
}

export async function registerAutostart() {
  if (isWindows) {
    await run('reg', ['add', RUN_KEY, '/v', RUN_VALUE, '/t', 'REG_SZ', '/d', `"${INSTALL_PATH}"`, '/f']);
    return;
  }

  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${MAC_LABEL}</string>
  <key>ProgramArguments</key><array><string>${INSTALL_PATH}</string></array>
  <key>RunAtLoad</key><true/>
</dict>
</plist>
`;
  await mkdir(join(homedir(), 'Library', 'LaunchAgents'), { recursive: true });
  await writeFile(PLIST_PATH, plist);
}

export async function uninstall() {
  if (isWindows) {
    await run('reg', ['delete', RUN_KEY, '/v', RUN_VALUE, '/f']).catch(() => {});
  } else {
    await rm(PLIST_PATH, { force: true });
  }
  log.info('Autoarranque eliminado. Puedes borrar la carpeta SquadStats si quieres quitar todo.');
}