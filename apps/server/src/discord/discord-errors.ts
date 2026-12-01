import { HttpException, Logger } from "@nestjs/common";

const logger = new Logger('DiscordErrors');

export function toUserMessage(err: unknown): string {
  if (err instanceof HttpException) return err.message;
  logger.error(err instanceof Error ? (err.stack ?? err.message) : String(err));
  return 'Algo salió mal. Intenta de nuevo en un momento.'
}