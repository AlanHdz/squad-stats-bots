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
    return this.#request<T>('GET', path, undefined, timeoutMs);
  }

  put<T = unknown>(path: string, body: unknown, timeoutMs = 10_000): Promise<T> {
    return this.#request<T>('PUT', path, body, timeoutMs);
  }

  async getOrNull<T>(path: string, timeoutMs?: number): Promise<T | null> {
    try {
      return await this.get<T>(path, timeoutMs);
    } catch (err) {
      if (err instanceof LcuError && err.status === 404) return null;
      throw err;
    }
  }

  #request<T>(method: 'GET' | 'PUT', path: string, body: unknown, timeoutMs?: number): Promise<T> {
    const payload = body === undefined ? undefined : JSON.stringify(body);

    return new Promise((resolve, reject) => {
      const req = request(
        {
          host: '127.0.0.1',
          port: this.#credentials.port,
          path,
          method,
          ca: RIOT_CA,
          checkServerIdentity: () => undefined,
          headers: {
            Authorization: 'Basic ' + Buffer.from(`riot:${this.#credentials.password}`).toString('base64'),
            Accept: 'application/json',
            ...(payload && { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }),
          },
          timeout: timeoutMs,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            const status = res.statusCode ?? 0;
            if (status < 200 || status >= 300) {
              reject(new LcuError(path, status, text));
              return;
            }
            if (!text) {
              resolve(undefined as T);
              return;
            }
            try {
              resolve(JSON.parse(text) as T);
            } catch (err) {
              reject(err);
            }
          });
        },
      );
      req.on('timeout', () => req.destroy(new Error(`${path} → timeout`)));
      req.on('error', reject);
      req.end(payload);
    });
  }
}