import { nullish, z } from "zod";


const lcuStatsSchema = z.looseObject({
  win: z.boolean(),
  kills: z.number(),
  deaths: z.number(),
  assists: z.number(),
  totalMinionsKilled: z.number().default(0),
  neutralMinionsKilled: z.number().default(0),
  totalDamageDealtToChampions: z.number().default(0),
  visionScore: z.number().default(0),
  goldEarned: z.number().default(0),
  goldSpent: z.number().optional(),
  wardsPlaced: z.number().optional(),
  turretKills: z.number().optional(),
  pentaKills: z.number().default(0),
  gameEndedInEarlySurrender: z.boolean().default(false),
  playerAugment1: z.number().default(0),
  playerAugment2: z.number().default(0),
  playerAugment3: z.number().default(0),
  playerAugment4: z.number().default(0),
  playerAugment5: z.number().default(0),
  playerAugment6: z.number().default(0),
});

const lcuParticipantSchema = z.looseObject({
  participantId: z.number(),
  teamId: z.number(),
  championId: z.number(),
  stats: lcuStatsSchema
});

const lcuIdentitySchema = z.looseObject({
  participantId: z.number(),
  player: z.looseObject({ 
    puuid: z.string(),
    gameName: z.string().default(''),
    tagLine: z.string().default('')
  })
});

export const lcuGameSchema = z.looseObject({
  gameId: z.number(),
  platformId: z.string(),
  gameCreation: z.number(),
  gameDuration: z.number(),
  gameMode: z.string(),
  gameType: z.string(),
  gameVersion: z.string(),
  queueId: z.number(),
  participants: z.array(lcuParticipantSchema).min(1),
  participantIdentities: z.array(lcuIdentitySchema).min(1)
});

export const matchUploadSchema = z.object({
  puuid: z.string().min(1),
  game: lcuGameSchema
});

export const presenceSchema = z.object({
  puuid: z.string().min(1),
  phase: z.string(),
  gameMode: z.string().nullish(),
  gameId: z.number().nullish(),
  queueId: z.number().nullish(),
  championId: z.number().nullish()
});

export const verifyStartSchema = z.object({
  puuid: z.string().min(1),
  gameName: z.string().min(1),
  tagLine: z.string().min(1),
});


export type LcuGame = z.infer<typeof lcuGameSchema>;
export type MatchUpload = z.infer<typeof matchUploadSchema>;
export type PresenceUpload = z.infer<typeof presenceSchema>;
export type VerifyStart = z.infer<typeof verifyStartSchema>;
