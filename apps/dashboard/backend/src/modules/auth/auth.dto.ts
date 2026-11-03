import type { ClientInfoType } from "@/core/util/client.util.js";

export type SignupInput = {
  email: string;
  password: string;
  client: ClientInfoType;
};

export type LoginInput = {
  email: string;
  password: string;
  client: ClientInfoType;
};

export type AuthTokensOutput = {
  accessToken: { token: string; expiresAt: Date };
  refreshToken: string;
};

export type AuthMeOutput = {
  email: string;
  emailVerifiedAt: Date | null;
};

// export type AuthMeOutput = AuthMe;
