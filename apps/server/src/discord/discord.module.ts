import { Module } from "@nestjs/common";
import { IntentsBitField } from 'discord.js';
import { ConfigService } from "@nestjs/config";
import { NecordModule } from 'necord';
import { Env, parseGuildIds } from "../config/env.schema";
import { DiscordEvents } from "./discord.events";
import { GuildSettingsService } from "./guild-settings.service";
import { ConfigCommands } from "./commands/config.commands";
import { RegistrarCommands } from "./commands/registrar.commands";
import { PlayersModule } from "../players/players.module";
import { DataDragonModule } from "../ddragon/ddragon.module";
import { QueueModule } from "../queue/queue.module";
import { AwardsPublisherProcessor } from "./awards-publisher.processor";

@Module({
  imports: [
    NecordModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        token: config.get('DISCORD_TOKEN', { infer: true }),
        intents: [IntentsBitField.Flags.Guilds],
        development: parseGuildIds(config.get('DISCORD_GUILD_IDS', { infer: true }))
      })
    }),
    PlayersModule,
    DataDragonModule,
    QueueModule
  ],
  providers: [DiscordEvents, 
    GuildSettingsService, 
    ConfigCommands, 
    RegistrarCommands,
    AwardsPublisherProcessor
  ]
})
export class DiscordModule {}