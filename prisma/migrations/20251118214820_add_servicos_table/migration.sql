/*
  Warnings:

  - You are about to drop the column `valor_consulta` on the `psicologas` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "consultas" ADD COLUMN     "servicoId" INTEGER;

-- AlterTable
ALTER TABLE "psicologas" DROP COLUMN "valor_consulta",
ADD COLUMN     "abordagemTerapeutica" TEXT,
ADD COLUMN     "formacaoAcademica" TEXT;

-- CreateTable
CREATE TABLE "servicos" (
    "id" SERIAL NOT NULL,
    "psicologaId" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "valor" DOUBLE PRECISION NOT NULL,
    "duracaoMin" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "servicos_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "servicos" ADD CONSTRAINT "servicos_psicologaId_fkey" FOREIGN KEY ("psicologaId") REFERENCES "psicologas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
