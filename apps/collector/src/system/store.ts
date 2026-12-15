import { randomUUIDv7 } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const MAX_REMEMBERED = 1000;

export interface State {
  installId: string;
  uploaded: string[];
  originalIcons: Record<string, number>;
}

export const STATE_DIR = process.platform === 'win32'
  ? join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'SquadStats') :
  join(homedir(), 'Library', 'Application Support', 'SquadStats');

const STATE_FILE = join(STATE_DIR, 'state.json');

export async function loadState(): Promise<State> {
  try {
    const state = JSON.parse(await readFile(STATE_FILE, 'utf8')) as Partial<State>;
    if (state.installId) {
      return { installId: state.installId, uploaded: state.uploaded ?? [], originalIcons: state.originalIcons ?? {} };
    }
  } catch {
    // Primera vez o archivo dañado: empezamos de cero.
  }
    return { installId: randomUUIDv7(), uploaded: [], originalIcons: {} };
}

export async function saveState(state: State) {
  await mkdir(STATE_DIR, { recursive: true });
  const data: State = { ...state, uploaded: state.uploaded.slice(-MAX_REMEMBERED) };
  const tmp = `${STATE_FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2));
  await rename(tmp, STATE_FILE);
}