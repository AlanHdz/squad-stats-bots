import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import { AccountByRiotData, BackfillPageData, FetchMatchData, MatchIdsData, RIOT_QUEUE, RiotJob, SummonerByPuuidData } from "../queue/riot-jobs";
import { Logger } from "@nestjs/common";
import { RiotClient } from "../riot/riot.client";
import { Job, UnrecoverableError, Queue, RateLimitError } from "bullmq";
import { RiotApiError, RiotRateLimitError } from "../riot/riot.error";
import { SyncService } from "../sync/sync.service";


@Processor(RIOT_QUEUE, {
  concurrency: 2,
  limiter: { max: 1, duration: 1_350 }
})
export class RiotProcessor extends WorkerHost {
  private readonly logger = new Logger(RiotProcessor.name);

  constructor(
    private readonly riot: RiotClient,
    private readonly sync: SyncService,
    @InjectQueue(RIOT_QUEUE) private readonly queue: Queue
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    try {
      return await this.handle(job)
    } catch (err) {
      if (err instanceof RiotRateLimitError) {
        this.logger.warn(`429 de Riot; pausando la cola ${err.retryAfterMs} ms`);
        await this.queue.rateLimit(err.retryAfterMs);
        throw new RateLimitError()
      }

      if (err instanceof RiotApiError && [400, 401, 403].includes(err.status)) {
        throw new UnrecoverableError(err.message);
      }

      throw err;
    }
  }

  private handle(job: Job) {
    switch(job.name) {
      case RiotJob.AccountByRiotId: {
        const { gameName, tagLine } = job.data as AccountByRiotData;
        return this.riot.getAccountByRiotId(gameName, tagLine);
      }
      case RiotJob.SummonerByPuuid: {
        const { puuid } = job.data as SummonerByPuuidData;
        return this.riot.getSummonetByPuuid(puuid);
      }
      case RiotJob.MatchIds: {
        const { playerId } = job.data as MatchIdsData;
        return this.sync.syncPlayer(playerId);
      }
      case RiotJob.BackfillPage: {
        return this.sync.backfillPage(job.data as BackfillPageData);
      }
      case RiotJob.FetchMatch: {
        const { matchId } = job.data as FetchMatchData;
        return this.sync.fetchMatch(matchId);
      }
      default: throw new UnrecoverableError(`Job desconocido: ${job.name}`);
    }
  }

}