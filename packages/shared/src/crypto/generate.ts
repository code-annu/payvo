import { randomBytes, randomInt } from "node:crypto";

const ALPHANUMERIC =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** Generate an exactly sized, cryptographically random alphanumeric ID. */
export function generateAlphaNumericId(length = 10): string {
  if (!Number.isSafeInteger(length) || length < 1) {
    throw new RangeError("ID length must be a positive safe integer");
  }

  return Array.from({ length }, () => ALPHANUMERIC[randomInt(ALPHANUMERIC.length)]).join("");
}

export type RandomCredentials = {
  id: string;
  secret: string;
};

/** Generate a public credential ID and a high-entropy secret. */
export function generateRandomCredentials(): RandomCredentials {
  const id = `pvo_${randomBytes(12).toString("base64url")}`;
  const secret = randomBytes(20).toString("base64url");
  return { id, secret };
}
