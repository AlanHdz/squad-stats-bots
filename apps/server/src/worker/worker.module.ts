import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { envSchema } from "../config/env.schema";
import { PrismaModule } from "../prisma/prisma.module";
import { QueueModule } from "../queue/queue.module";
import { RiotModule } from "../riot/riot.module";
import { RiotProcessor } from "./riot.processor";
import { SyncProcessor } from "./sync.processor";
import { SyncService } from "../sync/sync.service";


@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    PrismaModule,
    QueueModule,
    RiotModule
  ],
  providers: [RiotProcessor, SyncProcessor, SyncService]
})
export class WorkerModule {}