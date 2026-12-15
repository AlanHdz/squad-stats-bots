import { ConflictException, ForbiddenException, GoneException, HttpException, HttpStatus, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { RiotQueueService } from "../queue/riot-queue.service";
import { VerifyStart } from "./lcu-game.schema";
import { pickChallengeIcon } from "../riot/default-icons";

const CHALLENGE_TTL_MS = 20 * 60_000;
const CHECK_COOLDOWN_MS = 25_000;
const MAX_CHECKS = 30;

@Injectable()
export class DeviceVerificationService {
  private readonly logger = new Logger(DeviceVerificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly riotQueue: RiotQueueService
  ) {}

  //Crea o reutiliza el reto de icono para este dispositivo
  async start(installId: string, claim: VerifyStart) {
    const player = await this.findClaimedPlayer(claim);
    if (!player) throw new ForbiddenException('Esta cuenta de LoL no está registrada en el bot');

    const device = await this.prisma.collectorDevice.findUnique({
      where: { installId }
    });

    if (device?.revokedAt) throw new ForbiddenException('Este dispositivo fue bloqueado');

    if (device?.verifiedAt) {
      if (device.playerId === player.id) return { verified: true as const };
      throw new ForbiddenException('Este dispositivo ya está ligado a otra cuenta de LoL');
    }

    const now = new Date();
    const active = device?.challengeExpiresAt && device.challengeExpiresAt > now ? device : null;
    if (active) {
      if (active.playerId !== player.id || active.challengeLcuPuuid !== claim.puuid) {
        throw new ConflictException('Ya hay una verificación en curso en este dispositivo');
      }

      if (active.challengeAttempts >= MAX_CHECKS) {
        throw new HttpException('Demasiados intentos; espera unos minutos', HttpStatus.TOO_MANY_REQUESTS);
      }

      return { verified: false as const, iconId: active.challengeIconId!, expiresAt: active.challengeExpiresAt! }
    }

    const summoner = await this.riotQueue.getSummoner(player.puuid);
    
    if (!summoner) throw new NotFoundException('No encontré el perfil de LoL de esta cuenta');

    const challenge = {
      playerId: player.id,
      challengeLcuPuuid: claim.puuid,
      challengeIconId: pickChallengeIcon(summoner.profileIconId),
      challengeExpiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS),
      challengeAttempts: 0,
      challengeCheckedAt: null
    };

    await this.prisma.collectorDevice.upsert({
      where: { installId },
      create: { installId, ...challenge },
      update: challenge
    });
    this.logger.log(`Reto de ícono ${challenge.challengeIconId} para ${player.gameName}#${player.tagLine}`);
    return { verified: false as const, iconId: challenge.challengeIconId, expiresAt: challenge.challengeExpiresAt };
  }
  // Revisa con Riot si la cuenta ya tiene el icono del reto
  async check(installId: string) {
    const device = await this.prisma.collectorDevice.findUnique({
      where: { installId },
      include: { player: { select: { puuid: true, gameName: true, tagLine: true } } }
    });

    if (!device) throw new NotFoundException('Este dispositivo no tiene una verificación en curso');
    if (device.revokedAt) throw new ForbiddenException('Este dispositivo fue bloqueado');
    if (device.verifiedAt) return { verified: true as const };

    const { challengeIconId: iconId, challengeLcuPuuid: lcuPuuid, challengeExpiresAt: expiresAt } = device
    const now = new Date();
    if (iconId === null || !lcuPuuid || !expiresAt || expiresAt <= now || device.challengeAttempts >= MAX_CHECKS) {
      throw new GoneException('La verificacion expiro; hay que empezar otra');
    }
    
    //Reservamos el intento de forma atomica: si llega dos checks a la vez, solo uno va a llamar a Riot
    const claimed = await this.prisma.collectorDevice.updateMany({
      where: {
        installId,
        OR: [
          {
            challengeCheckedAt: null
          },
          { challengeCheckedAt: { lte: new Date(now.getTime() - CHECK_COOLDOWN_MS) } }
        ]
      },
      data: { challengeAttempts: { increment: 1 }, challengeCheckedAt: now }
    });

    const notYet = { verified: false as const, retryAfterSec: CHECK_COOLDOWN_MS / 1000 };
    if (claimed.count === 0) return notYet;

    const summoner = await this.riotQueue.getSummoner(device.player.puuid);
    if (summoner?.profileIconId !== iconId) return notYet;

    await this.prisma.$transaction([
      this.prisma.player.update({ where: { id: device.playerId }, data: { lcuPuuid } }),
      this.prisma.collectorDevice.update({
        where: { installId },
        data: {
          verifiedAt: now,
          challengeLcuPuuid: null,
          challengeIconId: null,
          challengeExpiresAt: null,
          challengeCheckedAt: null,
          challengeAttempts: 0
        }
      })
    ]);

    const name = `${device.player.gameName}#${device.player.tagLine}`;
    const others = await this.prisma.collectorDevice.count({
      where: { playerId: device.playerId, verifiedAt: { not: null }, revokedAt: null, installId: { not: installId } },
    });
    if (others > 0) this.logger.warn(`${name} verificó otro dispositivo (${others + 1} activos)`);
    else this.logger.log(`Dispositivo verificado para ${name}`);

    return { verified: true as const };

  }

  private async findClaimedPlayer(claim: VerifyStart) {
    const select = { id: true, puuid: true, gameName: true, tagLine: true }

    return (await this.prisma.player.findUnique({ where: { lcuPuuid: claim.puuid }, select })) ??
      (await this.prisma.player.findFirst({
        where: {
          gameName: { equals: claim.gameName, mode: 'insensitive' },
          tagLine: { equals: claim.tagLine, mode: 'insensitive' },
        },
        select
      }))
  }

}