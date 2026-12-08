-- CreateEnum
CREATE TYPE "MatchSource" AS ENUM ('RIOT_API', 'LCU');

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "source" "MatchSource" NOT NULL DEFAULT 'RIOT_API';

-- AlterTable
ALTER TABLE "MatchParticipant" ADD COLUMN     "augments" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "goldSpent" INTEGER,
ADD COLUMN     "turretKills" INTEGER,
ADD COLUMN     "wardsPlaced" INTEGER;

-- CreateTable
CREATE TABLE "CollectorDevice" (
    "installId" UUID NOT NULL,
    "playerId" UUID NOT NULL,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "CollectorDevice_pkey" PRIMARY KEY ("installId")
);

-- CreateIndex
CREATE INDEX "CollectorDevice_playerId_idx" ON "CollectorDevice"("playerId");

-- AddForeignKey
ALTER TABLE "CollectorDevice" ADD CONSTRAINT "CollectorDevice_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;


UPDATE "MatchParticipant" mp
SET "goldSpent"   = (p->>'goldSpent')::int,
    "wardsPlaced" = (p->>'wardsPlaced')::int,
    "turretKills" = (p->>'turretKills')::int
FROM "Match" m
CROSS JOIN LATERAL jsonb_array_elements(m.raw->'info'->'participants') AS p
JOIN "Player" pl ON pl.puuid = p->>'puuid'
WHERE mp."matchId" = m.id
  AND mp."playerId" = pl.id;