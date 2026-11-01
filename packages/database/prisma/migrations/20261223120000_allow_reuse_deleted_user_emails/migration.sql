-- Allow deleted accounts to release their email address while keeping active
-- user emails unique regardless of letter casing.
DROP INDEX "users_email_lower_key";

CREATE UNIQUE INDEX "users_email_active_unique"
ON "users" (LOWER("email"))
WHERE "deleted_at" IS NULL;
