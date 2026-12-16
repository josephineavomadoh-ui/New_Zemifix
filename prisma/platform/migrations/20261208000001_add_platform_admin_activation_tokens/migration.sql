-- CreateTable
CREATE TABLE "platform_admin_activation_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tokenHash" VARCHAR(128) NOT NULL,
    "userId" VARCHAR(100) NOT NULL,
    "userEmail" VARCHAR(255) NOT NULL,
    "tenantId" VARCHAR(100),
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "usedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_admin_activation_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_admin_activation_tokens_tokenHash_key" ON "platform_admin_activation_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "platform_admin_activation_tokens_userEmail_idx" ON "platform_admin_activation_tokens"("userEmail");
