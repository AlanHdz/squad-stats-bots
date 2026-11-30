import { Module } from "@nestjs/common";
import { QueueModule } from "../queue/queue.module";
import { PlayersService } from "./players.service";


@Module({
  imports: [QueueModule],
  providers: [PlayersService],
  exports: [PlayersService]
})
export class PlayersModule {}