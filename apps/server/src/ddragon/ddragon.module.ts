import { Module } from "@nestjs/common";
import { DataDragonService } from "./ddragon.service";

@Module({
  providers: [DataDragonService],
  exports: [DataDragonService]
})
export class DataDragonModule {}