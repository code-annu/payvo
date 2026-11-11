import type { ApiKeyStatus } from "@payvo/database";

export type ApiKeyInput = {
  userId: string;
  merchantId: string;
};

export type RotateApiKeyInput = ApiKeyInput & {
  oldKeyRevokeStrategy: OldKeyRevokeStrategy;
};

export type OldKeyRevokeStrategy = "IMMEDIATELY" | "24_HOURS";

export type ApiKeyOutput = {
  id: string;
  keyId: string;
  keySecret: string | null;
  status: ApiKeyStatus;
  graceEndsAt: Date | null;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
};

export type GeneratedApiKeyOutput = ApiKeyOutput & { keySecret: string };
