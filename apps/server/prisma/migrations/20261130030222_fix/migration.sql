/*
  Warnings:

  - You are about to drop the column `lastSycnedAt` on the `Player` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Player" DROP COLUMN "lastSycnedAt",
ADD COLUMN     "lastSyncedAt" TIMESTAMP(3);
