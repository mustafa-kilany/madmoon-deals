-- A seller's own computer may read the proof photo and pass it; the server reads it again afterwards.
-- Every certificate so far was read by the server.
CREATE TYPE "CertificateServerCheck" AS ENUM ('agreed', 'pending', 'disagreed');

ALTER TABLE "TestCertificate"
  ADD COLUMN "serverCheck" "CertificateServerCheck" NOT NULL DEFAULT 'agreed',
  ADD COLUMN "serverCheckAt" TIMESTAMP(3),
  ADD COLUMN "serverCheckTries" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "TestCertificate_serverCheck_serverCheckAt_idx" ON "TestCertificate"("serverCheck", "serverCheckAt");
