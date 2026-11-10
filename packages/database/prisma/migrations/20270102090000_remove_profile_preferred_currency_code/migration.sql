DROP INDEX IF EXISTS "user_profiles_preferred_currency_code_idx";

ALTER TABLE "user_profiles"
DROP COLUMN IF EXISTS "preferred_currency_code";
