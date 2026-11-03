import { prisma } from "@payvo/database";
import { randomUUID } from "node:crypto";

export class SessionFactory {
  static async create(
    userId: string,
    overrides: {
      userAgent?: string | null;
      ipAddress?: string | null;
      expiresAt?: Date;
      refreshTokenHash?: string;
    } = {},
  ) {
    return prisma.userSession.create({
      data: {
        userId,
        userAgent: overrides.userAgent ?? null,
        ipAddress: overrides.ipAddress ?? null,
        expiresAt: overrides.expiresAt ?? new Date(Date.now() + 86400000),
        refreshTokens: {
          create: {
            tokenHash: overrides.refreshTokenHash ?? `refresh-${randomUUID()}`,
          },
        },
      },
      include: { refreshTokens: true },
    });
  }
}
