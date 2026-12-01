import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { RiotQueueService } from "../queue/riot-queue.service";
import { randomInt } from "node:crypto";

const VERIFICATION_TTL_MS = 15 * 60 * 1000;
const VERIFY_DELAY_MS = 5 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 10;
const VERIFY_COOLDOWN_MS = 30 * 1000;

const DEFAULT_ICON_IDS = Array.from({ length: 29 }, (_, i) => i);

@Injectable()
export class PlayersService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly riotQueue: RiotQueueService
  ) {}

  async startVerification(discordId: string, riotId: string) {
    const { gameName, tagLine } = parseRiotId(riotId);

    const account = await this.riotQueue.lookupAccount(gameName, tagLine);
    if (!account) throw new NotFoundException(`No existe la cuenta ${riotId}`);

    const existing = await this.prisma.riotVerification.findUnique({ where: { discordId } });

    if (existing && existing.puuid === account.puuid && existing.expiresAt > new Date()) {
      return { ...existing, readyAt: readyAtOf(existing) }
    }

    const summoner = await this.riotQueue.getSummoner(account.puuid);
    if (!summoner) {
      throw new NotFoundException(`${account.gameName}#${account.tagLine} no tiene perfil de LoL en este servidor.`);
    }

    const choices = DEFAULT_ICON_IDS.filter((id) => id !== summoner.profileIconId);
    const iconId = choices[randomInt(choices.length)];

    const data = {
      puuid: account.puuid,
      gameName: account.gameName,
      tagLine: account.tagLine,
      iconId,
      attempts: 0,
      lastAttemptAt: null,
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS)
    };

    const verification = await this.prisma.riotVerification.upsert({
      where: { discordId },
      create: { discordId, ...data },
      update: data
    });

    return { ...verification, readyAt: readyAtOf(verification) }
    
  }

  async confirmVerification(discordId: string) {
    const pending = await this.prisma.riotVerification.findUnique({
      where: { discordId }
    })

    if (!pending) {
      throw new NotFoundException('No tienes una verificacióm pendiente. Usa /registrar primero.');
    }

    if (pending.expiresAt < new Date()) {
      await this.prisma.riotVerification.delete({ where: { discordId } });
      throw new BadRequestException('La verificación expiró. Usa /registrar otra vez');
    }

    const msLeft = readyAtOf(pending).getTime() - Date.now();
    if (msLeft > 0) {
      throw new BadRequestException(`Riot tarda unos minutos en ver el cambion de ícono. Intenta en ${Math.ceil(msLeft / 60_000)} min.`);
    }

    if (pending.attempts >= MAX_VERIFY_ATTEMPTS) {
      throw new BadRequestException('Demasiados intentos. Usa /registar otra vez.');
    }

    if (pending.lastAttemptAt) {
      const elapsed = Date.now() - pending.lastAttemptAt.getTime();
      if (elapsed < VERIFY_COOLDOWN_MS) {
        const wait = Math.ceil((VERIFY_COOLDOWN_MS - elapsed) / 1000);
        throw new BadRequestException(`Espera ${wait} s antes de volver a intentar.`);
      }
    }

    await this.prisma.riotVerification.update({
      where: { discordId },
      data: { attempts: { increment: 1 }, lastAttemptAt: new Date() },
    });

    const summoner = await this.riotQueue.getSummoner(pending.puuid);
    const currentIconId = summoner?.profileIconId ?? null;

    if (currentIconId !== pending.iconId) {
      return {
        verified: false as const,
        expectedIconId: pending.iconId,
        currentIconId,
        attemptsLeft: MAX_VERIFY_ATTEMPTS - pending.attempts - 1
      }
    }

    const player = await this.prisma.$transaction(async (tx) => {
      await tx.player.deleteMany({
        where: { discordId, puuid: { not: pending.puuid } }
      });

      const player = await tx.player.upsert({
        where: { puuid: pending.puuid },
        create: {
          discordId,
          puuid: pending.puuid,
          gameName: pending.gameName,
          tagLine: pending.tagLine
        },
        update: { discordId, gameName: pending.gameName, tagLine: pending.tagLine }
      })

      await tx.riotVerification.delete({ where: { discordId } });
      return player;
    });

    if (!player.backfillDone) {
      await this.riotQueue.enqueueBackfill(player.id);
    }

    return { verified: true as const, player };
  }

  async adminRegister(discordId: string, riotId: string) {
    const { gameName, tagLine } = parseRiotId(riotId);

    const account = await this.riotQueue.lookupAccount(gameName, tagLine);
    if (!account) throw new NotFoundException(`No existe la cuenta ${riotId}`);

    const riotData = {
      puuid: account.puuid,
      gameName: account.gameName,
      tagLine: account.tagLine
    };

    const player = await this.prisma.player.upsert({
      where: { discordId },
      create: { discordId, ...riotData },
      update: riotData
    });

    if (!player.backfillDone) {
      await this.riotQueue.enqueueBackfill(player.id);
    }

    return player;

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

function readyAtOf(verification: { expiresAt: Date }) {
  return new Date(verification.expiresAt.getTime() - VERIFICATION_TTL_MS + VERIFY_DELAY_MS);
}