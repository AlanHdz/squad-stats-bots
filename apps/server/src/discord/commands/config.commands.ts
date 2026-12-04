import { Injectable } from "@nestjs/common";
import { ChannelType, MessageFlags, PermissionFlagsBits, TextChannel } from "discord.js";
import { ChannelOption, Context, createCommandGroupDecorator, Options, type SlashCommandContext, Subcommand } from "necord";
import { GuildSettingsService } from "../guild-settings.service";

const ConfigurarGroup = createCommandGroupDecorator({
  name: 'configurar',
  description: 'Configuración del bot (solo admins)',
  defaultMemberPermissions: PermissionFlagsBits.ManageGuild
});

class CanalPremiosOptions {
  @ChannelOption({
    name: 'canal',
    description: 'Canal donde se publican los premios semanales',
    required: true,
    channel_types: [ChannelType.GuildText]
  })
  canal: TextChannel;
}

@Injectable()
@ConfigurarGroup()
export class ConfigCommands {

  constructor(private readonly settings: GuildSettingsService) {}

  @Subcommand({ name: 'canal-premios', description: 'Elige el canal de los premios semanales' })
  async onCanalPremios(
    @Context() [interaction]: SlashCommandContext,
    @Options() { canal }: CanalPremiosOptions
  ) {
    if (!interaction.inGuild() || !interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: 'Solos los admins del servidor pueden usar este comando.',
        flags: MessageFlags.Ephemeral
      });
    }

    const needed = [
      PermissionFlagsBits.ViewChannel,
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.EmbedLinks
    ];

    if (!canal.permissionsFor(interaction.client.user.id)?.has(needed)) {
      return interaction.reply({
        content: `No puedo publica en ${canal}: necesito ver el canal, enviar mensajes e insertar enlaces`,
        flags: MessageFlags.Ephemeral
      })
    }

    await this.settings.setAwardsChannel({ id: interaction.guildId, name: interaction.guild?.name ?? null }, canal.id);

    return interaction.reply({
      content: `Los premios semanales se publicarán en ${canal} cada lunes a las 10:00`,
      flags: MessageFlags.Ephemeral
    });

  }

}