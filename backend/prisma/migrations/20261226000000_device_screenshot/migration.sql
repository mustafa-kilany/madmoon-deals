-- A seller can prove a phone or laptop with a screenshot of its settings, not only a shop's report.
CREATE TYPE "CertificateKind" AS ENUM ('shop_certificate', 'device_screenshot');

ALTER TABLE "TestCertificate" ADD COLUMN "kind" "CertificateKind" NOT NULL DEFAULT 'shop_certificate';
