import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  RIOT_API_KEY: z.string().startsWith('RGAPI-'),
  RIOT_PLATFORM: z.enum(['la1', 'la2']).default('la1'),
  RIOT_REGION: z.enum(['americas']).default('americas')
});

export type Env = z.infer<typeof envSchema>;