/*
  Warnings:

  - A unique constraint covering the columns `[email]` on the table `Psicologa` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `email` to the `Psicologa` table without a default value. This is not possible if the table is not empty.
  - Added the required column `senhaHash` to the `Psicologa` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Psicologa" ADD COLUMN     "email" TEXT NOT NULL,
ADD COLUMN     "senhaHash" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Psicologa_email_key" ON "Psicologa"("email");
