-- CreateEnum
CREATE TYPE "MatchCategory" AS ENUM ('RANKED_SOLO', 'RANKED_FLEX', 'NORMAL', 'ARAM', 'ARAM_MAYHEM', 'ARENA', 'CLASH', 'CUSTOM', 'OTHER');

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "category" "MatchCategory" NOT NULL DEFAULT 'OTHER',
ADD COLUMN     "gameMode" TEXT;

-- CreateIndex
CREATE INDEX "Match_category_gameStartAt_idx" ON "Match"("category", "gameStartAt");

-- Modo de juego desde el JSON guardado (cambia de lugar según la fuente)
UPDATE "Match"
SET "gameMode" = CASE WHEN "source" = 'LCU' THEN "raw"->>'gameMode' ELSE "raw"->'info'->>'gameMode' END;

-- Categoría con las mismas reglas que matchCategory()
UPDATE "Match"
SET "category" = (CASE
  WHEN COALESCE("raw"->>'gameType', "raw"->'info'->>'gameType') = 'CUSTOM_GAME' THEN 'CUSTOM'
  WHEN "queueId" = 420 THEN 'RANKED_SOLO'
  WHEN "queueId" = 440 THEN 'RANKED_FLEX'
  WHEN "queueId" IN (400, 430, 480, 490) THEN 'NORMAL'
  WHEN "queueId" = 450 THEN 'ARAM'
  WHEN "queueId" = 2400 THEN 'ARAM_MAYHEM'
  WHEN "queueId" IN (1700, 1710, 1750) OR "gameMode" = 'CHERRY' THEN 'ARENA'
  WHEN "queueId" = 700 THEN 'CLASH'
  ELSE 'OTHER'
END)::"MatchCategory";