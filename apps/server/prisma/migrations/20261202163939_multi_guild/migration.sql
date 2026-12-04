-- 1. GuildSettings pasa a ser Guild. Renombrar conserva el canal ya configurado.
ALTER TABLE "GuildSettings" RENAME TO "Guild";
ALTER TABLE "Guild" RENAME COLUMN "guildId" TO "id";
ALTER TABLE "Guild" RENAME CONSTRAINT "GuildSettings_pkey" TO "Guild_pkey";
ALTER TABLE "Guild" ADD COLUMN "name" TEXT;
ALTER TABLE "Guild" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 2. Membresía grupo ↔ jugador
CREATE TABLE "GuildMember" (
    "guildId" TEXT NOT NULL,
    "playerId" UUID NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuildMember_pkey" PRIMARY KEY ("guildId","playerId")
);

CREATE INDEX "GuildMember_playerId_idx" ON "GuildMember"("playerId");

ALTER TABLE "GuildMember" ADD CONSTRAINT "GuildMember_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GuildMember" ADD CONSTRAINT "GuildMember_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 3. Hasta hoy había un solo grupo: los jugadores actuales son de él.
INSERT INTO "GuildMember" ("guildId", "playerId")
SELECT g."id", p."id" FROM "Guild" g CROSS JOIN "Player" p;

-- 4. Premios por grupo. Los que ya existen son del grupo actual;
--    si no hubiera grupo, se borran (awards:run los recalcula).
ALTER TABLE "WeeklyAward" ADD COLUMN "guildId" TEXT;
UPDATE "WeeklyAward" SET "guildId" = (SELECT "id" FROM "Guild" ORDER BY "updatedAt" LIMIT 1);
DELETE FROM "WeeklyAward" WHERE "guildId" IS NULL;
ALTER TABLE "WeeklyAward" ALTER COLUMN "guildId" SET NOT NULL;

DROP INDEX "WeeklyAward_weekStart_awardKey_playerId_key";
CREATE UNIQUE INDEX "WeeklyAward_guildId_weekStart_awardKey_playerId_key" ON "WeeklyAward"("guildId", "weekStart", "awardKey", "playerId");

ALTER TABLE "WeeklyAward" ADD CONSTRAINT "WeeklyAward_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;