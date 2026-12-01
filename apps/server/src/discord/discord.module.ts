import { Module } from "@nestjs/common";
import { IntentsBitField } from 'discord.js';
import { ConfigService } from "@nestjs/config";
import { NecordModule } from 'necord';
import { Env } from "../config/env.schema";
import { DiscordEvents } from "./discord.events";
import { GuildSettingsService } from "./guild-settings.service";
import { ConfigCommands } from "./commands/config.commands";
import { RegistrarCommands } from "./commands/registrar.commands";
import { PlayersModule } from "../players/players.module";
import { DataDragonModule } from "../ddragon/ddragon.module";

@Module({
  imports: [
    NecordModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        token: config.get('DISCORD_TOKEN', { infer: true }),
        intents: [IntentsBitField.Flags.Guilds],
        development: [config.get('DISCORD_GUILD_ID', { infer: true })]
      })
    }),
    PlayersModule,
    DataDragonModule
  ],
  providers: [DiscordEvents, GuildSettingsService, ConfigCommands, RegistrarCommands]
})
export class DiscordModule {}