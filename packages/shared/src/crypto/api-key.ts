import { createHash, randomBytes } from "node:crypto";

export type ApiKeyCredentials = {
  keyId: string;
  keySecret: string;
};

/** Generate an API key ID and its high-entropy secret. */
export function generateApiKeyCredentials(): ApiKeyCredentials {
  return {
    keyId: `pvo_${randomBytes(12).toString("base64url")}`,
    keySecret: randomBytes(20).toString("base64url"),
  };
}

/** Store this digest, never the raw API key secret, in persistent storage. */
export function hashApiKeySecret(keySecret: string): string {
  return createHash("sha256").update(keySecret, "utf8").digest("hex");
}
