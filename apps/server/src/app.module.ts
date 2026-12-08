import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { envSchema } from './config/env.schema';
import { PrismaModule } from './prisma/prisma.module';
import { HealthController } from './health/health.controller';
import { QueueModule } from './queue/queue.module';
import { PlayersModule } from './players/players.module';
import { AwardsModule } from './awards/awards.module';
import { DiscordModule } from './discord/discord.module';
import { CoreModule } from './core.module';
import { CollectorModule } from './collector/collector.module';

@Module({
  imports: [
    CoreModule,
    DiscordModule,
    CollectorModule
  ],
  controllers: [
    HealthController
  ],
  providers: [],
})
export class AppModule {}
