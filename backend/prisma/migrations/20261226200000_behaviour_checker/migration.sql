-- AlterTable
ALTER TABLE "RiskFlag" ADD COLUMN     "behaviour" JSONB;

-- CreateTable
CREATE TABLE "BehaviourModel" (
    "id" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "accounts" INTEGER NOT NULL,
    "trainedAt" TIMESTAMP(3) NOT NULL,
    "readySince" TIMESTAMP(3),

    CONSTRAINT "BehaviourModel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BehaviourScore" (
    "userId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "reasons" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BehaviourScore_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "BehaviourScore_score_idx" ON "BehaviourScore"("score");

-- CreateIndex
CREATE INDEX "Listing_auctionWinnerId_idx" ON "Listing"("auctionWinnerId");

-- CreateIndex
-- fastupdate off: new entries otherwise wait in a list that every search reads from end to end.
CREATE INDEX "TestCertificate_serialHashes_idx" ON "TestCertificate" USING GIN ("serialHashes") WITH (fastupdate = off);

-- AddForeignKey
ALTER TABLE "BehaviourScore" ADD CONSTRAINT "BehaviourScore_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

