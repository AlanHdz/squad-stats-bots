import { BadRequestException, CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { Env } from "../config/env.schema";
import type { Request } from 'express';

const sha256 = (value: string) => createHash('sha256').update(value).digest();
const installIdSchema = z.uuid()

@Injectable()
export class CollectorAuthGuard implements CanActivate {

  private readonly keyHash: Buffer;

  constructor(config: ConfigService<Env, true>) {
    this.keyHash = sha256(config.get('COLLECTOR_APP_KEY', { infer: true }));
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();

    const [scheme, token] = (req.headers.authorization ?? '').split(' ');

    if (scheme !== 'Bearer' || !token || !timingSafeEqual(sha256(token), this.keyHash)) {
      throw new UnauthorizedException();
    }

    if (!installIdSchema.safeParse(req.headers['x-install-id']).success) {
      throw new BadRequestException('Falta X-Install-Id o no es un UUID');
    }

    return true;

  }

}