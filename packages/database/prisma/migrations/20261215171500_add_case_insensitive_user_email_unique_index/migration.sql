-- Enforce email uniqueness independently of letter casing.
CREATE UNIQUE INDEX "users_email_lower_key"
ON "users" (LOWER("email"));
