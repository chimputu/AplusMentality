-- CreateTable
CREATE TABLE IF NOT EXISTS "SupportQuery" (
  "id" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'GENERAL',
  "targetType" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "senderId" TEXT NOT NULL,
  "senderName" TEXT,
  "senderEmail" TEXT,
  "senderRole" TEXT,
  "institutionId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SupportQuery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "SupportQueryReply" (
  "id" TEXT NOT NULL,
  "queryId" TEXT NOT NULL,
  "senderId" TEXT NOT NULL,
  "senderName" TEXT,
  "senderRole" TEXT,
  "message" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportQueryReply_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SupportQueryReply_queryId_fkey'
  ) THEN
    ALTER TABLE "SupportQueryReply"
      ADD CONSTRAINT "SupportQueryReply_queryId_fkey"
      FOREIGN KEY ("queryId") REFERENCES "SupportQuery"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SupportQuery_senderId_idx" ON "SupportQuery"("senderId");
CREATE INDEX IF NOT EXISTS "SupportQuery_targetType_status_idx" ON "SupportQuery"("targetType", "status");
CREATE INDEX IF NOT EXISTS "SupportQuery_institutionId_targetType_status_idx" ON "SupportQuery"("institutionId", "targetType", "status");
CREATE INDEX IF NOT EXISTS "SupportQuery_createdAt_idx" ON "SupportQuery"("createdAt");
CREATE INDEX IF NOT EXISTS "SupportQueryReply_queryId_createdAt_idx" ON "SupportQueryReply"("queryId", "createdAt");
