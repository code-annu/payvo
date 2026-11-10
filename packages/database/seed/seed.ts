import { prisma, type TransactionClient } from "../src/client.js";

const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "hi", name: "Hindi" },
  { code: "bn", name: "Bengali" },
  { code: "ta", name: "Tamil" },
  { code: "te", name: "Telugu" },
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

async function main() {
  await prisma.$transaction(async (tx) => {
    await seedLanguages(tx);
  });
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
