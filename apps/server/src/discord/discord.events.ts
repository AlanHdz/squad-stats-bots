import { Injectable, Logger } from "@nestjs/common";
import { Context, type ContextOf, Once } from "necord";

@Injectable()
export class DiscordEvents {
  private readonly logger = new Logger(DiscordEvents.name);

  @Once('clientReady')
  onReady(@Context() [client]: ContextOf<'clientReady'>) {
    this.logger.log(`Bot conectado como ${client.user.tag}`);
  }

}