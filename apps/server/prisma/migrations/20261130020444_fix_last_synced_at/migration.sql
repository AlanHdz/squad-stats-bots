/*
  Warnings:

  - You are about to drop the column `lastSyncedAt` on the `Player` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Player" DROP COLUMN "lastSyncedAt",
ADD COLUMN     "lastSycnedAt" TIMESTAMP(3);
