-- AlterTable
ALTER TABLE "Book"
  ADD COLUMN IF NOT EXISTS "license" TEXT,
  ADD COLUMN IF NOT EXISTS "attribution" TEXT,
  ADD COLUMN IF NOT EXISTS "isHidden" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "isCurated" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Book_isCurated_isHidden_idx" ON "Book"("isCurated", "isHidden");
