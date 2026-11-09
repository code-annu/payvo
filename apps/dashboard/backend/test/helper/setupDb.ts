import { prisma } from "@payvo/database";

export async function setupDb() {
  await prisma.merchant.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.supportedLanguage.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.userSession.deleteMany();
  await prisma.user.deleteMany();
}
