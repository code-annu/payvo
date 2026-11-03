import { prisma } from "@payvo/database";
import { hashPassword } from "@payvo/shared/auth";
import { randomUUID } from "node:crypto";

export class UserFactory {
  static async create(
    overrides: { email?: string; password?: string; deletedAt?: Date } = {},
  ) {
    const password = overrides.password ?? "Password123!";
    return prisma.user.create({
      data: {
        email: overrides.email ?? `user-${randomUUID()}@example.com`,
        passwordHash: await hashPassword(password),
        deletedAt: overrides.deletedAt || null,
      },
    });
  }
}
