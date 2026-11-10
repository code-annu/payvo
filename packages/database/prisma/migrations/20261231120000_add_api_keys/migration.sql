CREATE TYPE "api_key_status" AS ENUM ('ACTIVE', 'GRACE_PERIOD', 'REVOKED');

CREATE TABLE "api_keys" (
    "id" UUID NOT NULL,
    "merchant_id" UUID NOT NULL,
    "key_id" TEXT NOT NULL,
    "secret_hash" VARCHAR(255) NOT NULL,
    "status" "api_key_status" NOT NULL,
    "grace_ends_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "last_used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "api_keys_merchant_id_idx" ON "api_keys"("merchant_id");
CREATE UNIQUE INDEX "api_keys_one_active_per_merchant_key"
    ON "api_keys"("merchant_id")
    WHERE "status" = 'ACTIVE';

ALTER TABLE "api_keys"
ADD CONSTRAINT "api_keys_merchant_id_fkey"
FOREIGN KEY ("merchant_id") REFERENCES "merchants"("id") ON DELETE CASCADE ON UPDATE CASCADE;