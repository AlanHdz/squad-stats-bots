import { Processor, WorkerHost } from "@nestjs/bullmq";
import { DISCORD_QUEUE, DiscordJob, PublishAwardsData } from "../queue/riot-jobs";
import { Logger } from "@nestjs/common";
import { Client } from "discord.js";
import { PrismaService } from "../prisma/prisma.service";
import { GuildSettingsService } from "./guild-settings.service";
import { ConfigService } from "@nestjs/config";
import { Env } from "../config/env.schema";
import { Job, UnrecoverableError } from "bullmq";
import { buildAwardsEmbed } from "./awards-embed";

@Processor(DISCORD_QUEUE)
export class AwardsPublisherProcessor extends WorkerHost {
  private readonly logger = new Logger(AwardsPublisherProcessor.name);

  constructor(
    private readonly client: Client,
    private readonly prisma: PrismaService,
    private readonly guildSettings: GuildSettingsService,
    private readonly config: ConfigService<Env, true>
  ) {
    super();
  }

  async process(job: Job): Promise<unknown> {
    if (job.name !== DiscordJob.PublishWeeklyAwards) {
      throw new UnrecoverableError(`Job desconocido: ${job.name}`);
    }
    const { weekStartMs } = job.data as PublishAwardsData;
    return this.publishWeeklyAwards(new Date(weekStartMs));
  }

  private async publishWeeklyAwards(weekStart: Date) {
    if (!this.client.isReady()) throw new Error('El bot todavía no esta conectado');

    const guildId = this.config.get('DISCORD_GUILD_ID', { infer: true });
    const channelId = await this.guildSettings.getAwardsChannel(guildId);
    if (!channelId) {
      this.logger.warn('No hay canal de premios configurados; usa /configurar cana-premios');
      return { skipped: 'no-channel' };
    }

    const channel = await this.client.channels.fetch(channelId);
    if (!channel?.isSendable()) {
      throw new UnrecoverableError(`No puedo mandar mensajes al canal ${channelId}`);
    }

    const rows = await this.prisma.weeklyAward.findMany({
      where: { weekStart },
      select: { awardKey: true, value: true, games: true, player: { select: { discordId: true } } }
    });

    const message = await channel.send({
      content: '¡Ya salieron los premios de la semana!',
      embeds: [buildAwardsEmbed(weekStart, rows)]
    });

    this.logger.log(`Premios publicados en #${channelId} (${rows.length} ganador(es))`);

    return { messageId: message.id }

  }

}