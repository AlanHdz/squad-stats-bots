import { MatchCategory } from "../generated/prisma/client";

const NORMAL_QUEUES = new Set([400, 430, 480, 490]);
const ARENA_QUEUES = new Set([1700, 1710, 1750]);

export interface CategoryInput {
  queueId: number;
  gameType?: string | null;
  gameMode?: string | null;
}

export function matchCategory({ queueId, gameType, gameMode }: CategoryInput): MatchCategory {
  if (gameType === 'CUSTOM_GAME') return MatchCategory.CUSTOM;
  if (queueId === 420) return MatchCategory.RANKED_SOLO;
  if (queueId === 440) return MatchCategory.RANKED_FLEX;
  if (NORMAL_QUEUES.has(queueId)) return MatchCategory.NORMAL;
  if (queueId === 450) return MatchCategory.ARAM;
  if (queueId === 2400) return MatchCategory.ARAM_MAYHEM;
  if (ARENA_QUEUES.has(queueId) || gameMode === 'CHERRY') return MatchCategory.ARENA;
  if (queueId === 700) return MatchCategory.CLASH;
  return MatchCategory.OTHER; 
}