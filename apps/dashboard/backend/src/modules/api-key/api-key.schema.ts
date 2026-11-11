import { UUID_SCHEMA } from "@payvo/shared/schema";
import z from "zod";

export const ApiKeyMerchantParamSchema = {
  params: z.object({
    merchantId: UUID_SCHEMA.nonempty("Merchant ID cannot be empty"),
  }),
};

export const RevokeApiKeyParamSchema = {
  params: z.object({
    merchantId: UUID_SCHEMA.nonempty("Merchant ID cannot be empty"),
    apiKeyId: UUID_SCHEMA.nonempty("API key ID cannot be empty"),
  }),
};

export const RotateApiKeyBodySchema = {
  body: z.object({
    oldKeyRevokeStrategy: z.enum(["IMMEDIATELY", "24_HOURS"]),
  }),
};
