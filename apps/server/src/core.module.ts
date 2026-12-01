import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { QueueModule } from "./queue/queue.module";
import { PlayersModule } from "./players/players.module";
import { AwardsModule } from "./awards/awards.module";
import { envSchema } from "./config/env.schema";


@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    PrismaModule,
    QueueModule,
    PlayersModule,
    AwardsModule,
  ],
  exports: [PlayersModule, AwardsModule],
})
export class CoreModule {}