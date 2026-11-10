import { inject, injectable } from "inversify";
import {
  MerchantInactiveError,
  MerchantNotFoundError,
} from "../merchant.error.js";
import { MerchantRepository } from "../repository/merchant.repository.js";

@injectable()
export class MerchantContract {
  constructor(
    @inject(MerchantRepository)
    private readonly merchantRepository: MerchantRepository,
  ) {}

  async getActiveMerchantOwnedByUser(input: {
    userId: string;
    merchantId: string;
  }) {
    const merchant = await this.merchantRepository.findByIdAndUserId(
      input.merchantId,
      input.userId,
    );
    if (!merchant) throw new MerchantNotFoundError();
    if (merchant.status !== "ACTIVE") throw new MerchantInactiveError();
    return merchant;
  }
}

export default MerchantContract;
