/*
  Warnings:

  - A unique constraint covering the columns `[lcuPuuid]` on the table `Player` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "lcuPuuid" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Player_lcuPuuid_key" ON "Player"("lcuPuuid");
