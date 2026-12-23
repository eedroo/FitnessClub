-- R47: estilo da publicação (com foto e anexo) e o estilo que apareceu escolhido.
CREATE TYPE "PostStyle" AS ENUM ('CLASSIC', 'FOOTER', 'NUMBER', 'GLASS', 'SEPARATE');

ALTER TABLE "Post" ADD COLUMN "style" "PostStyle",
ADD COLUMN "styleShown" "PostStyle";

-- Publicações antigas, pela regra do carrossel: com foto e anexo, CLASSIC se era carrossel, SEPARATE se não era.
-- O resto (sem foto ou sem anexo) fica sem estilo. `styleShown` fica vazio: não entram na medição.
UPDATE "Post" SET "style" = 'CLASSIC' WHERE "carousel" = true AND cardinality("images") > 0 AND "workout" IS NOT NULL;
UPDATE "Post" SET "style" = 'SEPARATE' WHERE "carousel" = false AND cardinality("images") > 0 AND "workout" IS NOT NULL;
