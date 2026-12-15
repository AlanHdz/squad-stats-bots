import { appendFileSync, mkdirSync, renameSync, statSync } from "node:fs";
import { STATE_DIR } from "./store.ts";
import { join } from "node:path";

const LOG_FILE = join(STATE_DIR,  'collector.log')
const MAX_BYTES = 1024 * 1024;

function write(level: string, message: string) {
  const line = `${new Date().toISOString()} ${level} ${message}`;
  console.log(line);
  try {
    mkdirSync(STATE_DIR, { recursive: true });
    if ((statSync(LOG_FILE, { throwIfNoEntry: false })?.size ?? 0) > MAX_BYTES) {
      renameSync(LOG_FILE, `${LOG_FILE}.old`);
    }
    appendFileSync(LOG_FILE, line + '\n');
  } catch (error) {
    
  }
}

export const log = {
  info: (message: string) => write('INFO', message),
  warn: (message: string) => write('WARN', message),
  error: (message: string) => write('ERROR', message)
}
