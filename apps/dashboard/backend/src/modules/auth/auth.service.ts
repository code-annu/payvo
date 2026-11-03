import { dbTransaction } from "@payvo/database";
import { authConfig } from "@payvo/config/auth";
import {
  generateRefreshToken,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  verifyPassword,
} from "@payvo/shared/auth";
import { inject, injectable } from "inversify";
import {
  EmailAlreadyExistsError,
  ExpiredSessionError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
  RevokedRefreshTokenError,
  RevokedSessionError,
} from "./auth.error.js";
import type {
  AuthMeOutput,
  AuthTokensOutput,
  LoginInput,
  SignupInput,
} from "./auth.dto.js";
import { SessionRepository } from "./repository/session.repository.js";
import { UserRepository } from "./repository/user.repository.js";
import { addDays, addMinutes } from "date-fns";

@injectable()
export class AuthService {
  constructor(
    @inject(UserRepository) private readonly userRepo: UserRepository,
    @inject(SessionRepository) private readonly sessionRepo: SessionRepository,
  ) {}

  async signup(input: SignupInput): Promise<AuthTokensOutput> {
    const passwordHash = await hashPassword(input.password);
    const refreshToken = generateRefreshToken();
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const now = new Date();
    const sessionExpiresAt = addDays(now, authConfig.session.expiryDays);
    const accessTokenExpiresAt = addMinutes(
      now,
      authConfig.accessToken.expiryMinutes,
    );

    const created = await dbTransaction(async (tx) => {
      const existing = await this.userRepo.findByEmail(input.email, tx);
      if (existing) throw new EmailAlreadyExistsError();

      const user = await this.userRepo.create(
        { email: input.email, passwordHash },
        tx,
      );

      const session = await this.sessionRepo.create(
        {
          userId: user.id,
          userAgent: input.client.userAgent,
          ipAddress: input.client.ipAddress,
          expiresAt: sessionExpiresAt,
          refreshTokenHash,
        },
        tx,
      );

      return { userId: user.id, sessionId: session.id };
    });

    const accessToken = await signAccessToken(
      { sub: created.userId, sid: created.sessionId },
      {
        secret: authConfig.accessToken.secret,
        expiresAt: accessTokenExpiresAt,
      },
    );

    return {
      accessToken: { token: accessToken, expiresAt: accessTokenExpiresAt },
      refreshToken,
    };
  }

  async login(input: LoginInput): Promise<AuthTokensOutput> {
    const now = new Date();
    const sessionExpiresAt = addDays(now, authConfig.session.expiryDays);
    const accessTokenExpiresAt = addMinutes(
      now,
      authConfig.accessToken.expiryMinutes,
    );

    const created = await dbTransaction(async (tx) => {
      const user = await this.userRepo.findByEmail(input.email, tx);
      if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
        throw new InvalidCredentialsError("Invalid email or password");
      }

      const refreshToken = generateRefreshToken();
      const refreshTokenHash = hashRefreshToken(refreshToken);
      const session = await this.sessionRepo.create(
        {
          userId: user.id,
          userAgent: input.client.userAgent,
          ipAddress: input.client.ipAddress,
          expiresAt: sessionExpiresAt,
          refreshTokenHash,
        },
        tx,
      );
      return { userId: user.id, sessionId: session.id, refreshToken };
    });

    const accessToken = await signAccessToken(
      { sub: created.userId, sid: created.sessionId },
      {
        secret: authConfig.accessToken.secret,
        expiresAt: accessTokenExpiresAt,
      },
    );

    return {
      accessToken: { token: accessToken, expiresAt: accessTokenExpiresAt },
      refreshToken: created.refreshToken,
    };
  }

  async logout(sessionId: string): Promise<void> {
    await dbTransaction((tx) => this.sessionRepo.revokeSession(sessionId, tx));
  }

  async authMe(userId: string): Promise<AuthMeOutput> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new InvalidCredentialsError();

    return {
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt,
    };
  }

  async rotateToken(token: string): Promise<AuthTokensOutput> {
    const refreshTokenHash = hashRefreshToken(token);
    const now = new Date();
    const nextRefreshToken = generateRefreshToken();
    const nextRefreshTokenHash = hashRefreshToken(nextRefreshToken);
    const sessionExpiresAt = addDays(now, authConfig.session.expiryDays);
    const accessTokenExpiresAt = addMinutes(
      now,
      authConfig.accessToken.expiryMinutes,
    );

    const rotated = await dbTransaction(async (tx) => {
      const storedToken = await this.sessionRepo.findRefreshToken(
        refreshTokenHash,
        tx,
      );
      if (!storedToken) throw new InvalidRefreshTokenError();
      if (storedToken.revokedAt) throw new RevokedRefreshTokenError();
      if (storedToken.session.revokedAt) throw new RevokedSessionError();
      if (storedToken.session.expiresAt <= now) throw new ExpiredSessionError();
      if (storedToken.session.user.deletedAt)
        throw new InvalidCredentialsError();

      const revoked = await this.sessionRepo.revokeRefreshToken(
        storedToken.id,
        tx,
      );
      if (!revoked) throw new RevokedRefreshTokenError();

      await this.sessionRepo.rotate(
        {
          sessionId: storedToken.session.id,
          refreshTokenHash: nextRefreshTokenHash,
          expiresAt: sessionExpiresAt,
        },
        tx,
      );

      return {
        userId: storedToken.session.userId,
        sessionId: storedToken.session.id,
      };
    });

    const accessToken = await signAccessToken(
      { sub: rotated.userId, sid: rotated.sessionId },
      {
        secret: authConfig.accessToken.secret,
        expiresAt: accessTokenExpiresAt,
      },
    );

    return {
      accessToken: { token: accessToken, expiresAt: accessTokenExpiresAt },
      refreshToken: nextRefreshToken,
    };
  }
}
