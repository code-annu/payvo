import { SignJWT, jwtVerify } from "jose";
import type { JWTPayload } from "jose";

export type AccessTokenPayload = JWTPayload & {
  sub: string;
  sid: string;
};

export type AccessTokenOptions = {
  secret: string;
  expiresAt: Date | number | string;
  issuer?: string;
  audience?: string | string[];
};

export type VerifyAccessTokenOptions = {
  secret: string;
  issuer?: string;
  audience?: string | string[];
};

function signingKey(secret: string): Uint8Array {
  if (secret.length === 0) {
    throw new Error("JWT secret must not be empty");
  }

  return new TextEncoder().encode(secret);
}


function expiration(value: Date | number | string): Date | number | string {
  return value instanceof Date ? Math.floor(value.getTime() / 1_000) : value;
}

export async function signAccessToken(
  payload: AccessTokenPayload,
  options: AccessTokenOptions,
): Promise<string> {
  const builder = new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(expiration(options.expiresAt));

  if (options.issuer !== undefined) builder.setIssuer(options.issuer);
  if (options.audience !== undefined) builder.setAudience(options.audience);

  return builder.sign(signingKey(options.secret));
}

export async function verifyAccessToken(
  token: string,
  options: VerifyAccessTokenOptions | string,
): Promise<AccessTokenPayload> {
  const config = typeof options === "string" ? { secret: options } : options;
  const { payload } = await jwtVerify<AccessTokenPayload>(
    token,
    signingKey(config.secret),
    {
      algorithms: ["HS256"],
      ...(config.issuer === undefined ? {} : { issuer: config.issuer }),
      ...(config.audience === undefined ? {} : { audience: config.audience }),
    },
  );

  if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
    throw new Error("Access token payload is missing sub or sid");
  }

  return payload;
}

