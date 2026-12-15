import { Module } from "@nestjs/common";
import { DataDragonModule } from "../ddragon/ddragon.module";
import { CollectorController } from "./collector.controller";
import { CollectorService } from "./collector.service";
import { CollectorAuthGuard } from "./collector-auth.guard";
import { QueueModule } from "../queue/queue.module";
import { DeviceVerificationService } from "./device-verification.service";

@Module({
imports: [DataDragonModule, QueueModule],
  controllers: [CollectorController],
  providers: [CollectorService, CollectorAuthGuard, DeviceVerificationService]
})
export class CollectorModule {}