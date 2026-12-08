import { Body, Controller, Headers, HttpCode, Post, UseGuards } from "@nestjs/common";
import { CollectorAuthGuard } from "./collector-auth.guard";
import { CollectorService } from "./collector.service";
import { type MatchUpload, matchUploadSchema, presenceSchema, type PresenceUpload } from "./lcu-game.schema";

@Controller('collector')
@UseGuards(CollectorAuthGuard)
export class CollectorController {

  constructor (private readonly collector: CollectorService) {}

  @Post('matches')
  @HttpCode(200)
  ingestMatch(
    @Headers('x-install-id') installId: string,
    @Body({ schema: matchUploadSchema }) body: MatchUpload
  ) {
    return this.collector.ingestMatch(installId, body);
  }

  @Post('presence')
  @HttpCode(204)
  async presence(
    @Headers('x-install-id') installId: string,
    @Body({ schema: presenceSchema }) body: PresenceUpload
  ) {
    await this.collector.presence(installId, body);
  }

}