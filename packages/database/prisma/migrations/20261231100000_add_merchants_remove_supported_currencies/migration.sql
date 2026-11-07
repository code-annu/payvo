-- The preferred currency remains a profile value, but it is no longer backed
-- by a separate supported-currencies table.
ALTER TABLE "user_profiles"
DROP CONSTRAINT IF EXISTS "user_profiles_preferred_currency_code_fkey";

DROP TABLE IF EXISTS "supported_currencies";

CREATE TYPE "merchant_status" AS ENUM ('ACTIVE', 'SUSPENDED', 'CLOSED');

CREATE TABLE "merchants" (
    "id" UUID NOT NULL,
    "mid" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "closed_at" TIMESTAMPTZ(6),
    "status" "merchant_status" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "merchants_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "merchants_mid_key" ON "merchants"("mid");
CREATE INDEX "merchants_user_id_idx" ON "merchants"("user_id");

ALTER TABLE "merchants"
ADD CONSTRAINT "merchants_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
