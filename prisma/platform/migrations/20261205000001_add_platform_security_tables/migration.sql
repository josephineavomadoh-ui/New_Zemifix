-- AlterTable
ALTER TABLE "tenant_deployments" ADD COLUMN "fencingToken" VARCHAR(100),
ADD COLUMN "leaseExpiresAt" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "platform_registration_otps" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "otpCode" VARCHAR(10) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "verifiedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_registration_otps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_consumed_proof_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tokenHash" VARCHAR(128) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "consumedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_consumed_proof_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_rate_limits" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "rateKey" VARCHAR(200) NOT NULL,
    "requestCount" INTEGER NOT NULL DEFAULT 1,
    "resetAt" TIMESTAMPTZ NOT NULL,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_rate_limits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_registration_otps_email_key" ON "platform_registration_otps"("email");

-- CreateIndex
CREATE INDEX "platform_registration_otps_email_idx" ON "platform_registration_otps"("email");

-- CreateIndex
CREATE UNIQUE INDEX "platform_consumed_proof_tokens_tokenHash_key" ON "platform_consumed_proof_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "platform_consumed_proof_tokens_tokenHash_idx" ON "platform_consumed_proof_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "platform_consumed_proof_tokens_email_idx" ON "platform_consumed_proof_tokens"("email");

-- CreateIndex
CREATE UNIQUE INDEX "platform_rate_limits_rateKey_key" ON "platform_rate_limits"("rateKey");

-- CreateIndex
CREATE INDEX "platform_rate_limits_rateKey_idx" ON "platform_rate_limits"("rateKey");
