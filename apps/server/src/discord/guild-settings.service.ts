import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class GuildSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  setAwardsChannel(guildId: string, channelId: string) {
    return this.prisma.guildSettings.upsert({
      where: { guildId },
      create: { guildId, awardsChannelId: channelId },
      update: { awardsChannelId: channelId }
    });
  }

  async getAwardsChannel(guildId: string) {
    const settings = await this.prisma.guildSettings.findUnique({ where: { guildId } });
    return settings?.awardsChannelId ?? null;
  }

}