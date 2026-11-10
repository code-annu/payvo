import {  randomInt } from "node:crypto";

const ALPHANUMERIC =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** Generate an exactly sized, cryptographically random alphanumeric ID. */
export function generateAlphaNumericId(length = 10): string {
  if (!Number.isSafeInteger(length) || length < 1) {
    throw new RangeError("ID length must be a positive safe integer");
  }

  return Array.from(
    { length },
    () => ALPHANUMERIC[randomInt(ALPHANUMERIC.length)],
  ).join("");
}
