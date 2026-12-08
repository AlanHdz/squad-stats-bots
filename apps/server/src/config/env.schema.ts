import { z } from "zod";

const DISCORD_ID = /^\d{17,20}$/;

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  RIOT_API_KEY: z.string().startsWith('RGAPI-'),
  RIOT_PLATFORM: z.enum(['la1', 'la2']).default('la1'),
  RIOT_REGION: z.enum(['americas']).default('americas'),
  DISCORD_TOKEN: z.string().min(1),
  DISCORD_GUILD_IDS: z.string()
    .refine(
      (v) => v.split(',').every((id) => DISCORD_ID.test(id)),
      'IDs de servidores de Discord separados por comas, sin espacios',
    ),
  COLLECTOR_APP_KEY: z.string().min(32, 'Debes tener una key'),
});

export type Env = z.infer<typeof envSchema>;

export const parseGuildIds = (value: string) => value.split(',')