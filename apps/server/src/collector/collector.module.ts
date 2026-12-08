import { Module } from "@nestjs/common";
import { DataDragonModule } from "../ddragon/ddragon.module";
import { CollectorController } from "./collector.controller";
import { CollectorService } from "./collector.service";
import { CollectorAuthGuard } from "./collector-auth.guard";

@Module({
  imports: [DataDragonModule],
  controllers: [CollectorController],
  providers: [CollectorService, CollectorAuthGuard]
})
export class CollectorModule {}