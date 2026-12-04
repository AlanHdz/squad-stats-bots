import { Injectable, Logger } from "@nestjs/common";
import { Button, type ButtonContext, Context, Options, SlashCommand, type SlashCommandContext, StringOption } from "necord";
import { GuildRef, PlayersService } from "../../players/players.service";
import { DataDragonService } from "../../ddragon/ddragon.service";
import { APIActionRowComponent, APIButtonComponent, APIEmbed, ButtonStyle, ComponentType, MessageFlags } from "discord.js";
import { toUserMessage } from "../discord-errors";


const VERIFY_BUTTON_ID = 'verify-confirm';

class RegistrarOptions {
  @StringOption({
    name: 'riot-id',
    description: 'Tu Riot ID, por ejemplo Nombre#LAN',
    required: true
  })
  riotId: string;
}

interface VerifyView {
  gameName: string;
  tagLine: string;
  expiresAt: Date;
  readyAt: Date;
}

const unix = (date: Date) => Math.floor(date.getTime() / 1000);

function guildOf(intereaction: SlashCommandContext[0] | ButtonContext[0]): GuildRef | null {
  if (!intereaction.inGuild()) return null;
  return { id: intereaction.guildId, name: intereaction.guild?.name ?? null };
}

function verifyMessage(
  v: VerifyView,
  iconUrl: string,
  ready: boolean,
): { embeds: APIEmbed[]; components: APIActionRowComponent<APIButtonComponent>[] } {
  return {
    embeds: [
      {
        title: `Verifica tu cuenta: ${v.gameName}#${v.tagLine}`,
        description: [
          '1. Abre LoL y cambia tu ícono de perfil a **este**.',
          '2. Cierra sesión en LoL y vuelve a entrar.',
          ready
            ? '3. Presiona **Verificar**.'
            : `3. Riot tarda unos minutos en ver el cambio: el botón se habilita <t:${unix(v.readyAt)}:R>.`,
          '',
          `Expira <t:${unix(v.expiresAt)}:R>.`,
        ].join('\n'),
        image: { url: iconUrl },
        color: 0x0ac8b9,
      },
    ],
    components: [
      {
        type: ComponentType.ActionRow,
        components: [
          {
            type: ComponentType.Button,
            style: ready ? ButtonStyle.Success : ButtonStyle.Secondary,
            label: ready ? '✅ Verificar' : '⏳ Espera…',
            custom_id: VERIFY_BUTTON_ID,
            disabled: !ready,
          },
        ],
      },
    ],
  };
}

@Injectable()
export class RegistrarCommands {
  private readonly logger = new Logger(RegistrarCommands.name);

  constructor(
    private readonly players: PlayersService,
    private readonly ddragon: DataDragonService
  ) {}

  @SlashCommand({ name: 'registrar', description: 'Liga tu cuenta de LoL' })
  async onRegistrar(
    @Context() [interaction]: SlashCommandContext,
    @Options() { riotId }: RegistrarOptions
  ) {

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const guild = guildOf(interaction);
    if (!guild) return interaction.editReply({ content: 'Usa este comando dentro de un servidor' });

    try {
      const result = await this.players.startRegistration(interaction.user.id, riotId, guild);

      if (result.status === 'joined') {
        return interaction.editReply({
          content: `Ya estabas verificado como **${result.player?.gameName}#${result.player?.tagLine}**`
        })
      }

      const pending = result.verification;
      const iconUrl = await this.ddragon.profileIconUrl(pending.iconId);
      const msUntilReady = pending.readyAt.getTime() - Date.now();

      await interaction.editReply(verifyMessage(pending, iconUrl, msUntilReady <= 0));
      if (msUntilReady > 0) {
        setTimeout(() => {
          interaction
            .editReply(verifyMessage(pending, iconUrl, true))
            .catch((err) => this.logger.warn(`No se pudo habilitar el botón: ${err}`));
        }, msUntilReady);
      }
      
    } catch (err) {
      return interaction.editReply({ content: toUserMessage(err) });
    }

  }

  @Button(VERIFY_BUTTON_ID)
  async onVerificar(@Context() [interaction]: ButtonContext) {
    await interaction.deferUpdate();

    const guild = guildOf(interaction);
    if (!guild) {
      return interaction.followUp({ content: 'Usa este botón dentro de un servidor', flags: MessageFlags.Ephemeral });
    }

    try {
      
      const result = await this.players.confirmVerification(interaction.user.id, guild)

      if (result.verified) {
        return interaction.editReply({
          content: `Cuenta verificada **${result.player.gameName}#${result.player.tagLine}**.\n` +
            'Estoy trayendo tus partidas de 2026; puede tardar un rato. Ya puedes regresar tu ícono',
          embeds: [],
          components: []
        });
      }

      return interaction.followUp({
        content: `Tu icono actual es #${result.currentIconId ?? '?'} y debe ser #${result.expectedIconId}. ` +
          'Si ya lo cambiaste, cierra sesión en LoL y vuelve a entrar. ' + 
          `Intentos restantes: ${result.attemptsLeft}.`,
          flags: MessageFlags.Ephemeral
      })

    } catch (err) {
      return interaction.followUp({ content: toUserMessage(err), flags: MessageFlags.Ephemeral });
    }

  }

}