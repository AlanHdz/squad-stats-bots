import { readFile } from 'node:fs/promises';
import { request } from 'node:https';
import { join } from 'node:path';
import { RIOT_CA } from './riot-ca.ts';

export interface LcuCredentials {
  port: number;
  password: string;
}

export class LcuError extends Error {
  readonly status: number;

  constructor(path: string, status: number, body: string) {
    super(`${path} → ${status}: ${body.slice(0, 200)}`);
    this.status = status;
  }
}

const LOCKFILE_DIRS = [
  process.env.LOL_DIR,
  'C:\\Riot Games\\League of Legends',
  '/Applications/League of Legends.app/Contents/LoL',
].filter((dir): dir is string => Boolean(dir));

export async function findClient(): Promise<LcuCredentials | null> {
  for (const dir of LOCKFILE_DIRS) {
    try {
      const raw = await readFile(join(dir, 'lockfile'), 'utf8');
      const [, , port, password] = raw.trim().split(':');
      if (port && password) return { port: Number(port), password };
    } catch {
      // No está en esta carpeta: probamos la siguiente.
    }
  }
  return null;
}

export class Lcu {
  readonly #credentials: LcuCredentials;

  constructor(credentials: LcuCredentials) {
    this.#credentials = credentials;
  }

  get<T>(path: string, timeoutMs = 10_000): Promise<T> {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          host: '127.0.0.1',
          port: this.#credentials.port,
          path,
          method: 'GET',
          ca: RIOT_CA,
          checkServerIdentity: () => undefined,
          headers: {
            Authorization: 'Basic ' + Buffer.from(`riot:${this.#credentials.password}`).toString('base64'),
            Accept: 'application/json',
          },
          timeout: timeoutMs,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => {
            const body = Buffer.concat(chunks).toString('utf8');
            const status = res.statusCode ?? 0;
            if (status !== 200) {
              reject(new LcuError(path, status, body));
              return;
            }
            try {
              resolve(JSON.parse(body) as T);
            } catch (err) {
              reject(err);
            }
          });
        },
      );
      req.on('timeout', () => req.destroy(new Error(`${path} → timeout`)));
      req.on('error', reject);
      req.end();
    });
  }

  async getOrNull<T>(path: string, timeoutMs?: number): Promise<T | null> {
    try {
      return await this.get<T>(path, timeoutMs);
    } catch (err) {
      if (err instanceof LcuError && err.status === 404) return null;
      throw err;
    }
  }
}