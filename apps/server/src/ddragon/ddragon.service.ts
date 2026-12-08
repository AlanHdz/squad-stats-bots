import { Injectable, Logger } from "@nestjs/common";

const VERSIONS_URL = 'https://ddragon.leagueoflegends.com/api/versions.json';
const CDN_URL = 'https://ddragon.leagueoflegends.com/cdn';
const VERSION_TTL_MS = 6 * 60 * 60 * 1000;

@Injectable()
export class DataDragonService {
  private readonly logger = new Logger(DataDragonService.name);
  private cached: { version: string; fetchedAt: number } | null = null;
  private champions: { version: string, byKey: Map<number, string> } | null = null;

  async version(): Promise<string> {
    if (this.cached && Date.now() - this.cached.fetchedAt < VERSION_TTL_MS) {
      return this.cached.version;
    }

    try {
      const res = await fetch(VERSIONS_URL, { signal: AbortSignal.timeout(5_000) });
      if (!res.ok) throw new Error(`Data Dragon respondió ${res.status}`);
      const [latest] = (await res.json()) as string[];
      this.cached = { version: latest, fetchedAt: Date.now() };
      return latest;
    } catch (err) {
      if (this.cached) {
        this.logger.warn(`No se pudo actualiza la versión; uso ${this.cached.version}`);
        return this.cached.version
      }
      throw err;
    }

  }

  async profileIconUrl(iconId: number) {
    return `${CDN_URL}/${await this.version()}/img/profileicon/${iconId}.png`;
  }

  async championNames(): Promise<Map<number, string>> {
    const version = await this.version();
    if (this.champions?.version === version) return this.champions.byKey;

    const res = await fetch(`${CDN_URL}/${version}/data/en_US/champion.json`, {
      signal: AbortSignal.timeout(10_000)
    });

    if (res.ok) throw new Error(`Data Dragon respondió ${res.status}`);

    const { data } = (await res.json()) as { data: Record<string, { id: string, key: string }> };

    const byKey = new Map(Object.values(data).map((c) => [Number(c.key), c.id]));
    this.champions = { version, byKey };
    return byKey;

  }

}