-- R32: pedidos à IA ficam na fila quando o modelo está sobrecarregado ou fora do ar.
ALTER TABLE "AiRequest" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "AiRequest" ADD COLUMN "retryAt" TIMESTAMP(3);
