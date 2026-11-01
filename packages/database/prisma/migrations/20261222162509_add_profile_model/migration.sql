-- CreateEnum
CREATE TYPE "user_theme" AS ENUM ('SYSTEM', 'LIGHT', 'DARK');

-- CreateTable
CREATE TABLE "supported_languages" (
    "code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(100) NOT NULL,

    CONSTRAINT "supported_languages_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "supported_currencies" (
    "code" CHAR(3) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "minor_unit" SMALLINT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "supported_currencies_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "user_id" UUID NOT NULL,
    "fullname" VARCHAR(120) NOT NULL,
    "phone_number" VARCHAR(20),
    "phone_verified_at" TIMESTAMPTZ(6),
    "profile_picture_url" VARCHAR(2048),
    "preferred_language_code" VARCHAR(10) NOT NULL,
    "preferred_currency_code" CHAR(3) NOT NULL,
    "theme" "user_theme" NOT NULL DEFAULT 'SYSTEM',
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE INDEX "user_profiles_preferred_language_code_idx" ON "user_profiles"("preferred_language_code");

-- CreateIndex
CREATE INDEX "user_profiles_preferred_currency_code_idx" ON "user_profiles"("preferred_currency_code");

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_preferred_language_code_fkey" FOREIGN KEY ("preferred_language_code") REFERENCES "supported_languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_preferred_currency_code_fkey" FOREIGN KEY ("preferred_currency_code") REFERENCES "supported_currencies"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
