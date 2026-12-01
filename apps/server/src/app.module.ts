import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { envSchema } from './config/env.schema';
import { PrismaModule } from './prisma/prisma.module';
import { HealthController } from './health/health.controller';
import { QueueModule } from './queue/queue.module';
import { PlayersModule } from './players/players.module';
import { AwardsModule } from './awards/awards.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    PrismaModule,
    QueueModule,
    PlayersModule,
    AwardsModule
  ],
  controllers: [
    HealthController
  ],
  providers: [],
})
export class AppModule {}
