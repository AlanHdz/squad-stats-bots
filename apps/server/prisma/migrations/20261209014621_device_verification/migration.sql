-- AlterTable
ALTER TABLE "CollectorDevice" ADD COLUMN     "challengeAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "challengeCheckedAt" TIMESTAMP(3),
ADD COLUMN     "challengeExpiresAt" TIMESTAMP(3),
ADD COLUMN     "challengeIconId" INTEGER,
ADD COLUMN     "challengeLcuPuuid" TEXT;
