-- CreateEnum
CREATE TYPE "BusinessCheckPurpose" AS ENUM ('verify', 'sign');

-- CreateEnum
CREATE TYPE "RfpCategory" AS ENUM ('it', 'construction', 'office', 'logistics', 'marketing', 'other');

-- CreateEnum
CREATE TYPE "RfpStatus" AS ENUM ('open', 'awarded', 'cancelled');

-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL,
    "registrationNo" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "activity" TEXT NOT NULL,
    "registeredYear" INTEGER,
    "signatoryName" TEXT NOT NULL,
    "signatoryTitle" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT 'Amman',
    "providerRef" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessCheck" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "purpose" "BusinessCheckPurpose" NOT NULL,
    "rfpId" TEXT,
    "version" INTEGER,
    "stateHash" TEXT,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "outcome" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "BusinessCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rfp" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "RfpCategory" NOT NULL,
    "summary" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "budgetMinFils" INTEGER,
    "budgetMaxFils" INTEGER,
    "deliveryPlace" TEXT NOT NULL,
    "closesAt" TIMESTAMP(3) NOT NULL,
    "openToAll" BOOLEAN NOT NULL DEFAULT true,
    "status" "RfpStatus" NOT NULL DEFAULT 'open',
    "awardedBidId" TEXT,
    "awardReason" TEXT,
    "awardedAt" TIMESTAMP(3),
    "awardedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Rfp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RfpInvite" (
    "rfpId" TEXT NOT NULL,
    "registrationNo" TEXT NOT NULL,

    CONSTRAINT "RfpInvite_pkey" PRIMARY KEY ("rfpId","registrationNo")
);

-- CreateTable
CREATE TABLE "RfpQuestion" (
    "id" TEXT NOT NULL,
    "rfpId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT,
    "answeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RfpQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RfpBid" (
    "id" TEXT NOT NULL,
    "rfpId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "priceFils" INTEGER NOT NULL,
    "deliveryDays" INTEGER NOT NULL,
    "validUntil" TIMESTAMP(3) NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "shortlisted" BOOLEAN NOT NULL DEFAULT false,
    "replacedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RfpBid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RfpContract" (
    "id" TEXT NOT NULL,
    "rfpId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "vendorSignedAt" TIMESTAMP(3),
    "vendorSignedBy" TEXT,
    "requesterSignedAt" TIMESTAMP(3),
    "requesterSignedBy" TEXT,
    "changesRequestedAt" TIMESTAMP(3),
    "changesRequestedBy" TEXT,
    "changesNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RfpContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessFile" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "rfpId" TEXT,
    "bidId" TEXT,
    "contractId" TEXT,
    "version" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Company_registrationNo_key" ON "Company"("registrationNo");

-- CreateIndex
CREATE UNIQUE INDEX "Company_userId_key" ON "Company"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessCheck_stateHash_key" ON "BusinessCheck"("stateHash");

-- CreateIndex
CREATE INDEX "BusinessCheck_userId_idx" ON "BusinessCheck"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Rfp_number_key" ON "Rfp"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Rfp_awardedBidId_key" ON "Rfp"("awardedBidId");

-- CreateIndex
CREATE INDEX "Rfp_status_closesAt_idx" ON "Rfp"("status", "closesAt");

-- CreateIndex
CREATE INDEX "Rfp_companyId_idx" ON "Rfp"("companyId");

-- CreateIndex
CREATE INDEX "RfpInvite_registrationNo_idx" ON "RfpInvite"("registrationNo");

-- CreateIndex
CREATE INDEX "RfpQuestion_rfpId_idx" ON "RfpQuestion"("rfpId");

-- CreateIndex
CREATE INDEX "RfpBid_rfpId_companyId_idx" ON "RfpBid"("rfpId", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "RfpContract_rfpId_key" ON "RfpContract"("rfpId");

-- CreateIndex
CREATE INDEX "BusinessFile_rfpId_idx" ON "BusinessFile"("rfpId");

-- CreateIndex
CREATE INDEX "BusinessFile_bidId_idx" ON "BusinessFile"("bidId");

-- CreateIndex
CREATE INDEX "BusinessFile_contractId_idx" ON "BusinessFile"("contractId");

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessCheck" ADD CONSTRAINT "BusinessCheck_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rfp" ADD CONSTRAINT "Rfp_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rfp" ADD CONSTRAINT "Rfp_awardedBidId_fkey" FOREIGN KEY ("awardedBidId") REFERENCES "RfpBid"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RfpInvite" ADD CONSTRAINT "RfpInvite_rfpId_fkey" FOREIGN KEY ("rfpId") REFERENCES "Rfp"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RfpQuestion" ADD CONSTRAINT "RfpQuestion_rfpId_fkey" FOREIGN KEY ("rfpId") REFERENCES "Rfp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RfpQuestion" ADD CONSTRAINT "RfpQuestion_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RfpBid" ADD CONSTRAINT "RfpBid_rfpId_fkey" FOREIGN KEY ("rfpId") REFERENCES "Rfp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RfpBid" ADD CONSTRAINT "RfpBid_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RfpContract" ADD CONSTRAINT "RfpContract_rfpId_fkey" FOREIGN KEY ("rfpId") REFERENCES "Rfp"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessFile" ADD CONSTRAINT "BusinessFile_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessFile" ADD CONSTRAINT "BusinessFile_rfpId_fkey" FOREIGN KEY ("rfpId") REFERENCES "Rfp"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessFile" ADD CONSTRAINT "BusinessFile_bidId_fkey" FOREIGN KEY ("bidId") REFERENCES "RfpBid"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessFile" ADD CONSTRAINT "BusinessFile_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "RfpContract"("id") ON DELETE SET NULL ON UPDATE CASCADE;
