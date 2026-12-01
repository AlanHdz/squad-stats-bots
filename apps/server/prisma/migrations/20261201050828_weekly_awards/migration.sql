-- CreateTable
CREATE TABLE "WeeklyAward" (
    "id" UUID NOT NULL,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "awardKey" TEXT NOT NULL,
    "playerId" UUID NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "games" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeeklyAward_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WeeklyAward_playerId_idx" ON "WeeklyAward"("playerId");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyAward_weekStart_awardKey_playerId_key" ON "WeeklyAward"("weekStart", "awardKey", "playerId");

-- AddForeignKey
ALTER TABLE "WeeklyAward" ADD CONSTRAINT "WeeklyAward_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
