import { generateAlphaNumericId } from "@payvo/shared/crypto";
import { inject, injectable } from "inversify";
import type {
  CreateMerchantInput,
  MerchantInput,
  MerchantOutput,
} from "./merchant.dto.js";
import {
  MerchantNotFoundError,
  MerchantStatusConflictError,
} from "./merchant.error.js";
import { MerchantRepository } from "./repository/merchant.repository.js";

@injectable()
export class MerchantService {
  constructor(
    @inject(MerchantRepository)
    private readonly merchantRepository: MerchantRepository,
  ) {}

  async createMerchant(input: CreateMerchantInput): Promise<MerchantOutput> {
    let mid: string;
    do {
      mid = generateAlphaNumericId();
    } while (await this.merchantRepository.findByMid(mid));

    return this.merchantRepository.create(input.userId, mid);
  }

  async getMerchant(input: MerchantInput): Promise<MerchantOutput> {
    const merchant = await this.merchantRepository.findByIdAndUserId(
      input.merchantId,
      input.userId,
    );
    if (!merchant) throw new MerchantNotFoundError();

    return merchant;
  }

  async getUserMerchants(userId: string): Promise<MerchantOutput[]> {
    return this.merchantRepository.findAllByUserId(userId);
  }

  async closeMerchant(input: MerchantInput): Promise<MerchantOutput> {
    const merchant = await this.getMerchant(input);
    if (merchant.status !== "ACTIVE") {
      throw new MerchantStatusConflictError(
        "Only an active merchant can be closed",
      );
    }

    const updated = await this.merchantRepository.updateStatusIfCurrent({
      merchantId: input.merchantId,
      userId: input.userId,
      currentStatus: "ACTIVE",
      status: "CLOSED",
      closedAt: new Date(),
    });
    if (!updated) {
      throw new MerchantStatusConflictError(
        "Merchant status changed before it could be closed",
      );
    }

    return updated;
  }

  async activateMerchant(input: MerchantInput): Promise<MerchantOutput> {
    const merchant = await this.getMerchant(input);
    if (merchant.status !== "CLOSED") {
      throw new MerchantStatusConflictError(
        "Only a closed merchant can be activated",
      );
    }

    const updated = await this.merchantRepository.updateStatusIfCurrent({
      merchantId: input.merchantId,
      userId: input.userId,
      currentStatus: "CLOSED",
      status: "ACTIVE",
      closedAt: null,
    });
    if (!updated) {
      throw new MerchantStatusConflictError(
        "Merchant status changed before it could be activated",
      );
    }

    return updated;
  }
}
