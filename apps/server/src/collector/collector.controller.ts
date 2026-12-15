import { Body, Controller, Headers, HttpCode, Post, UseGuards } from "@nestjs/common";
import { CollectorAuthGuard } from "./collector-auth.guard";
import { CollectorService } from "./collector.service";
import { type MatchUpload, matchUploadSchema, presenceSchema, type PresenceUpload, type VerifyStart, verifyStartSchema } from "./lcu-game.schema";
import { DeviceVerificationService } from "./device-verification.service";

@Controller('collector')
@UseGuards(CollectorAuthGuard)
export class CollectorController {

  constructor(
    private readonly collector: CollectorService,
    private readonly verification: DeviceVerificationService
  ) { }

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
  
  @Post('verify/start')
  @HttpCode(200)
  startVerification(
    @Headers('x-install-id') installId: string,
    @Body({ schema: verifyStartSchema }) body: VerifyStart
  ) {
    return this.verification.start(installId, body);
  }

  @Post('verify/check')
  @HttpCode(200)
  checkVerification(@Headers('x-install-id') installId: string) {
    return this.verification.check(installId);
  }

}