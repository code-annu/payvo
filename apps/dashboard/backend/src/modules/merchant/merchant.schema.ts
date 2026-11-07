import { UUID_SCHEMA } from "@payvo/shared/schema";
import z from "zod";

export const MerchantParamSchema = {
  params: z.object({
    merchantId: UUID_SCHEMA.nonempty("Merchant ID cannot be empty"),
  }),
};
