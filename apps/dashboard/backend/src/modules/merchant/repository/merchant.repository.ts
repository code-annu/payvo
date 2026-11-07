import { prisma } from "@payvo/database";
import type { MerchantStatus } from "@payvo/database";
import { injectable } from "inversify";
import type { MerchantOutput } from "../merchant.dto.js";

const merchantSelect = {
  id: true,
  mid: true,
  userId: true,
  closedAt: true,
  status: true,
} as const;

@injectable()
export class MerchantRepository {
  async findByMid(mid: string): Promise<{ id: string } | null> {
    return prisma.merchant.findUnique({
      where: { mid },
      select: { id: true },
    });
  }

  async create(userId: string, mid: string): Promise<MerchantOutput> {
    return prisma.merchant.create({
      data: { userId, mid, status: "ACTIVE" },
      select: merchantSelect,
    });
  }

  async findByIdAndUserId(
    merchantId: string,
    userId: string,
  ): Promise<MerchantOutput | null> {
    return prisma.merchant.findFirst({
      where: { id: merchantId, userId },
      select: merchantSelect,
    });
  }

  async findAllByUserId(userId: string): Promise<MerchantOutput[]> {
    return prisma.merchant.findMany({
      where: { userId },
      select: merchantSelect,
      orderBy: { createdAt: "asc" },
    });
  }

  async updateStatusIfCurrent(input: {
    merchantId: string;
    userId: string;
    currentStatus: MerchantStatus;
    status: MerchantStatus;
    closedAt: Date | null;
  }): Promise<MerchantOutput | null> {
    const updated = await prisma.merchant.updateMany({
      where: {
        id: input.merchantId,
        userId: input.userId,
        status: input.currentStatus,
      },
      data: { status: input.status, closedAt: input.closedAt },
    });

    if (updated.count === 0) return null;

    return this.findByIdAndUserId(input.merchantId, input.userId);
  }
}
