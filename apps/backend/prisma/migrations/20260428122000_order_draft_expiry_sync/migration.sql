ALTER TABLE "OrderDraft"
ADD COLUMN IF NOT EXISTS "stateExpiresAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "OrderDraft_stateExpiresAt_idx"
ON "OrderDraft"("stateExpiresAt");
