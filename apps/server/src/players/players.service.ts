import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { RiotQueueService } from "../queue/riot-queue.service";
import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client/extension";

const VERIFICATION_TTL_MS = 15 * 60 * 1000;
const VERIFY_DELAY_MS = 5 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 10;
const VERIFY_COOLDOWN_MS = 30 * 1000;

const DEFAULT_ICON_IDS = Array.from({ length: 29 }, (_, i) => i);

export interface GuildRef {
  id: string;
  name: string | null;
}

@Injectable()
export class PlayersService {

  constructor(
    private readonly prisma: PrismaService,
    private readonly riotQueue: RiotQueueService
  ) { }

  async startRegistration(discordId: string, riotId: string, guild: GuildRef) {
    const { gameName, tagLine } = parseRiotId(riotId);

    const account = await this.riotQueue.lookupAccount(gameName, tagLine);
    if (!account) throw new NotFoundException(`No existe la cuenta ${riotId}`);

    //Ya se verifico la cuenta en otro servidor y solo se une a este grupo
    const player = await this.prisma.player.findUnique({ where: { discordId } });
    if (player?.puuid === account.puuid) {
      await this.prisma.$transaction((tx) => this.joinGuild(tx, guild, player.id));
      return { status: 'joined' as const, player };
    }

    const existing = await this.prisma.riotVerification.findUnique({ where: { discordId } });

    if (existing && existing.puuid === account.puuid && existing.expiresAt > new Date()) {
      return { status: 'pending' as const, verification: { ...existing, readyAt: readyAtOf(existing) } };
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

    return { status: 'pending' as const, verification: { ...verification, readyAt: readyAtOf(verification) } }

  }

  async confirmVerification(discordId: string, guild: GuildRef) {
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

      const previousGuilds = await tx.guildMember.findMany({
        where: { player: { discordId, puuid: { not: pending.puuid } } },
        select: { guildId: true }
      });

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

      await tx.guildMember.createMany({
        data: previousGuilds.map((g) => ({ guildId: g.guildId, playerId: player.id })),
        skipDuplicates: true
      });

      await this.joinGuild(tx, guild, player.id);

      await tx.riotVerification.delete({ where: { discordId } });
      return player;
    });

    if (!player.backfillDone) {
      await this.riotQueue.enqueueBackfill(player.id);
    }

    return { verified: true as const, player };
  }

  async adminRegister(discordId: string, riotId: string, guildId: string) {
    const { gameName, tagLine } = parseRiotId(riotId);

    const account = await this.riotQueue.lookupAccount(gameName, tagLine);
    if (!account) throw new NotFoundException(`No existe la cuenta ${riotId}`);

    const riotData = {
      puuid: account.puuid,
      gameName: account.gameName,
      tagLine: account.tagLine
    };

    const player = await this.prisma.$transaction(async (tx) => {
      const player = await tx.player.upsert({
        where: { discordId },
        create: { discordId, ...riotData },
        update: riotData
      });
      await this.joinGuild(tx, { id: guildId, name: null }, player.id);
      return player;
    });

    if (!player.backfillDone) {
      await this.riotQueue.enqueueBackfill(player.id);
    }

    return player;
  }

  private async joinGuild(tx: Prisma.TransactionClient, guild: GuildRef, playerId: string) {
    await tx.guild.upsert({
      where: {
        id: guild.id
      },
      create: { id: guild.id, name: guild.name },
      update: guild.name ? { name: guild.name } : {}
    });
    await tx.guildMember.upsert({
      where: { guildId_playerId: { guildId: guild.id, playerId } },
      create: { guildId: guild.id, playerId },
      update: {},
    })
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