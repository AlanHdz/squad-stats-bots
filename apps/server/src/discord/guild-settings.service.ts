import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { GuildRef } from "../players/players.service";

@Injectable()
export class GuildSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  setAwardsChannel(guild: GuildRef, channelId: string) {
    return this.prisma.guild.upsert({
      where: { id: guild.id },
      create: { id: guild.id, name: guild.name, awardsChannelId: channelId },
      update: { awardsChannelId: channelId, ...(guild.name ? { name: guild.name } : {}) }
    });
  }

  async getAwardsChannel(guildId: string) {
    const settings = await this.prisma.guild.findUnique({ where: { id: guildId } });
    return settings?.awardsChannelId ?? null;
  }

}