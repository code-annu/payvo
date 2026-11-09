import { prisma } from "@payvo/database";
import type { MerchantStatus } from "@payvo/database";
import { randomUUID } from "node:crypto";

export class MerchantFactory {
  static async create(
    userId: string,
    overrides: { status?: MerchantStatus; closedAt?: Date | null } = {},
  ) {
    const status = overrides.status ?? "ACTIVE";
    return prisma.merchant.create({
      data: {
        userId,
        mid: `test-${randomUUID()}`,
        status,
        closedAt:
          overrides.closedAt ?? (status === "CLOSED" ? new Date() : null),
      },
    });
  }
}
