import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { RiotQueueService } from "../queue/riot-queue.service";


@Injectable()
export class PlayersService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly riotQueue: RiotQueueService
  ) {}

  async register(discordId: string, riotId: string) {
    const { gameName, tagLine } = parseRiotId(riotId);
    
    const account = await this.riotQueue.lookupAccount(gameName, tagLine);
    if (!account) throw new NotFoundException(`No existe la cuenta ${riotId}`);

    const riotData = {
      puuid: account.puuid,
      gameName: account.gameName,
      tagLine: account.tagLine
    }

    return this.prisma.player.upsert({
      where: { discordId },
      create: { discordId, ...riotData },
      update: riotData
    });
  }

}

function parseRiotId(riotId: string) {
  const value = riotId.trim();
  const hash = value.lastIndexOf('#');
  if (hash <= 0 || hash === value.length - 1) {
    throw new BadRequestException('Formato invalido, usa Nombre#TAG');
  }

  return { gameName: value.slice(0, hash), tagLine: value.slice(hash + 1) };
}