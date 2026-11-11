import { prisma, type TransactionClient } from "@payvo/database";
import { injectable } from "inversify";
import type { ApiKeyOutput } from "../api-key.dto.js";
import { addHours } from "date-fns";

const apiKeySelect = {
  id: true,
  keyId: true,
  status: true,
  graceEndsAt: true,
  revokedAt: true,
  lastUsedAt: true,
} as const;

@injectable()
export class ApiKeyRepository {
  async revokeById(
    apiKeyId: string,
    merchantId: string,
    now: Date,
  ): Promise<ApiKeyOutput | null> {
    const result = await prisma.apiKey.updateMany({
      where: {
        id: apiKeyId,
        merchantId,
        status: { in: ["ACTIVE", "GRACE_PERIOD"] },
      },
      data: { status: "REVOKED", revokedAt: now, graceEndsAt: null },
    });
    if (result.count === 0) return null;

    const apiKey = await prisma.apiKey.findUnique({
      where: { id: apiKeyId },
      select: apiKeySelect,
    });
    return apiKey ? { ...apiKey, keySecret: null } : null;
  }

  async findActive(
    merchantId: string,
    db?: TransactionClient,
  ): Promise<ApiKeyOutput | null> {
    const client = db ?? prisma;
    const apiKey = await client.apiKey.findFirst({
      where: { merchantId, status: "ACTIVE" },
      select: apiKeySelect,
    });
    return apiKey ? { ...apiKey, keySecret: null } : null;
  }

  async findAllByMerchantId(merchantId: string): Promise<ApiKeyOutput[]> {
    const apiKeys = await prisma.apiKey.findMany({
      where: { merchantId },
      select: apiKeySelect,
      orderBy: { createdAt: "desc" },
    });
    return apiKeys.map((apiKey) => ({ ...apiKey, keySecret: null }));
  }

  async create(
    input: { merchantId: string; keyId: string; secretHash: string },
    db: TransactionClient,
  ): Promise<ApiKeyOutput> {
    const apiKey = await db.apiKey.create({
      data: {
        merchantId: input.merchantId,
        keyId: input.keyId,
        secretHash: input.secretHash,
        status: "ACTIVE",
      },
      select: apiKeySelect,
    });
    return { ...apiKey, keySecret: null };
  }

  async updateOldKeyForRotation(
    input: {
      id: string;
      strategy: "IMMEDIATELY" | "24_HOURS";
      now: Date;
    },
    db: TransactionClient,
  ): Promise<void> {
    await db.apiKey.update({
      where: { id: input.id, status: "ACTIVE" },
      data:
        input.strategy === "IMMEDIATELY"
          ? { status: "REVOKED", revokedAt: input.now, graceEndsAt: null }
          : {
              status: "GRACE_PERIOD",
              graceEndsAt: addHours(input.now, 24),
            },
    });
  }
}
