import { authConfig } from "@payvo/config/auth";
import type { AccessTokenPayload } from "@payvo/shared/auth";
import { verifyAccessToken } from "@payvo/shared/auth";
import type { NextFunction, Request, Response } from "express";
import { inject, injectable } from "inversify";
import {
  InvalidAccessTokenError,
  InvalidCredentialsError,
  MissingAccessTokenError,
} from "@/modules/auth/auth.error.js";
import { UserContract } from "@/modules/auth/contract/user.contract.js";

export interface AuthRequest extends Request {
  auth?: AccessTokenPayload;
}

@injectable()
export class AuthenticateMiddleware {
  constructor(
    @inject(UserContract) private readonly userContract: UserContract,
  ) {}

  readonly handle = async (
    req: AuthRequest,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new MissingAccessTokenError();
    }

    let payload: AccessTokenPayload;
    try {
      const token = authHeader.slice("Bearer ".length).trim();
      if (!token) throw new Error("Access token is empty");
      payload = await verifyAccessToken(token, authConfig.accessToken.secret);
    } catch {
      throw new InvalidAccessTokenError();
    }

    const user = await this.userContract.getUserById(payload.sub);
    if (!user) {
      throw new InvalidCredentialsError(
        "Token belongs to a deleted or missing user",
      );
    }

    req.auth = payload;
    next();
  };
}
