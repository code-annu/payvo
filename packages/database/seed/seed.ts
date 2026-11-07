import { prisma, type TransactionClient } from "../src/client.js";

const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "hi", name: "Hindi" },
  { code: "bn", name: "Bengali" },
  { code: "ta", name: "Tamil" },
  { code: "te", name: "Telugu" },
] as const;

const SUPPORTED_CURRENCIES = [
  { code: "INR", name: "Indian Rupee", minorUnit: 2 },
  { code: "USD", name: "US Dollar", minorUnit: 2 },
  { code: "EUR", name: "Euro", minorUnit: 2 },
  { code: "GBP", name: "British Pound", minorUnit: 2 },
  { code: "JPY", name: "Japanese Yen", minorUnit: 0 },
] as const;

const COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "GB", name: "United Kingdom" },
  { code: "IE", name: "Ireland" },
  { code: "FR", name: "France" },
  { code: "DE", name: "Germany" },
  { code: "ES", name: "Spain" },
  { code: "IT", name: "Italy" },
  { code: "PT", name: "Portugal" },
  { code: "NL", name: "Netherlands" },
  { code: "BE", name: "Belgium" },
  { code: "CH", name: "Switzerland" },
  { code: "AT", name: "Austria" },
  { code: "SE", name: "Sweden" },
  { code: "NO", name: "Norway" },
  { code: "DK", name: "Denmark" },
  { code: "FI", name: "Finland" },
  { code: "PL", name: "Poland" },
  { code: "CZ", name: "Czechia" },
  { code: "GR", name: "Greece" },
  { code: "TR", name: "Turkey" },
  { code: "UA", name: "Ukraine" },
  { code: "RU", name: "Russia" },
  { code: "AU", name: "Australia" },
  { code: "NZ", name: "New Zealand" },
  { code: "JP", name: "Japan" },
  { code: "KR", name: "South Korea" },
  { code: "CN", name: "China" },
  { code: "IN", name: "India" },
  { code: "PK", name: "Pakistan" },
  { code: "BD", name: "Bangladesh" },
  { code: "LK", name: "Sri Lanka" },
  { code: "NP", name: "Nepal" },
  { code: "SG", name: "Singapore" },
  { code: "MY", name: "Malaysia" },
  { code: "TH", name: "Thailand" },
  { code: "VN", name: "Vietnam" },
  { code: "ID", name: "Indonesia" },
  { code: "PH", name: "Philippines" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "QA", name: "Qatar" },
  { code: "ZA", name: "South Africa" },
  { code: "NG", name: "Nigeria" },
  { code: "KE", name: "Kenya" },
  { code: "EG", name: "Egypt" },
  { code: "BR", name: "Brazil" },
  { code: "MX", name: "Mexico" },
  { code: "AR", name: "Argentina" },
  { code: "CL", name: "Chile" },
] as const;

async function seedLanguages(tx: TransactionClient) {
  for (const lang of SUPPORTED_LANGUAGES) {
    await tx.supportedLanguage.upsert({
      where: { code: lang.code },
      update: { name: lang.name },
      create: { code: lang.code, name: lang.name },
    });
  }
  console.log(`Seeded ${SUPPORTED_LANGUAGES.length} supported languages.`);
}

async function seedCurrencies(tx: TransactionClient) {
  for (const currency of SUPPORTED_CURRENCIES) {
    await tx.supportedCurrency.upsert({
      where: { code: currency.code },
      update: {
        name: currency.name,
        minorUnit: currency.minorUnit,
        isEnabled: true,
      },
      create: {
        code: currency.code,
        name: currency.name,
        minorUnit: currency.minorUnit,
        isEnabled: true,
      },
    });
  }
  console.log(`Seeded ${SUPPORTED_CURRENCIES.length} supported currencies.`);
}

async function seedCountries() {
  const [{ exists }] = await prisma.$queryRaw<
    Array<{ exists: string | null }>
  >`SELECT to_regclass('public.countries')::text AS exists`;

  if (!exists) {
    console.warn(
      'Skipping countries seed: table "public.countries" does not exist in the current schema.',
    );
    return;
  }

  for (const country of COUNTRIES) {
    await prisma.$executeRaw`
      INSERT INTO "countries" ("code", "name")
      VALUES (${country.code}, ${country.name})
      ON CONFLICT ("code") DO UPDATE
      SET "name" = EXCLUDED."name"
    `;
  }
  console.log(`Seeded ${COUNTRIES.length} countries.`);
}

async function main() {
  await prisma.$transaction(async (tx) => {
    await seedLanguages(tx);
    await seedCurrencies(tx);
  });

  await seedCountries();
}

main()
  .then(() => {
    console.log("Database seed completed.");
  })
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
