import { Module } from "@nestjs/common";
import { RiotClient } from "./riot.client";


@Module({
  providers: [RiotClient],
  exports: [RiotClient]
})
export class RiotModule {}