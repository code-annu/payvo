import { createHash, randomBytes } from "node:crypto";

/** Generate a 512-bit, URL-safe opaque refresh token. */
export function generateRefreshToken(): string {
  return randomBytes(64).toString("base64url");
}

/** Store this digest, never the raw refresh token, in persistent storage. */
export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
