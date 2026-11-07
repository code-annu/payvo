import type { MerchantStatus } from "@payvo/database";

export type CreateMerchantInput = {
  userId: string;
};

export type MerchantInput = {
  userId: string;
  merchantId: string;
};

export type MerchantOutput = {
  id: string;
  mid: string;
  userId: string;
  closedAt: Date | null;
  status: MerchantStatus;
};
