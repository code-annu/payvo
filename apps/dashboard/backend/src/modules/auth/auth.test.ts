import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TransactionClient } from "@payvo/database";
import {
  ExpiredSessionError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
  RevokedRefreshTokenError,
  RevokedSessionError,
} from "./auth.error.js";
import { AuthService } from "./auth.service.js";
import type { SessionRepository } from "./repository/session.repository.js";
import type { UserRepository } from "./repository/user.repository.js";

const mocks = vi.hoisted(() => ({
  dbTransaction: vi.fn(),
  hashRefreshToken: vi.fn((token: string) => `hash:${token}`),
  generateRefreshToken: vi.fn(() => "next-refresh-token"),
  signAccessToken: vi.fn(async (_payload: unknown, _options: unknown) => "access-token"),
}));

vi.mock("@payvo/database", () => ({ dbTransaction: mocks.dbTransaction }));
vi.mock("@payvo/config/auth", () => ({
  authConfig: {
    accessToken: { secret: "test-secret", expiryMinutes: 15 },
    session: { expiryDays: 30 },
  },
}));
vi.mock("@payvo/shared/auth", () => ({
  generateRefreshToken: mocks.generateRefreshToken,
  hashRefreshToken: mocks.hashRefreshToken,
  hashPassword: vi.fn(),
  signAccessToken: mocks.signAccessToken,
  verifyPassword: vi.fn(),
}));

describe("AuthService.rotateToken", () => {
  const tx = {} as TransactionClient;
  const storedToken = {
    id: "refresh-token-id",
    revokedAt: null as Date | null,
    session: {
      id: "session-id",
      userId: "user-id",
      revokedAt: null as Date | null,
      expiresAt: new Date(Date.now() + 60_000),
      user: { deletedAt: null as Date | null },
    },
  };
  const findRefreshToken = vi.fn();
  const revokeRefreshToken = vi.fn();
  const rotate = vi.fn();
  const revokeSession = vi.fn();
  const findById = vi.fn();
  const authService = new AuthService(
    { findById } as unknown as UserRepository,
    {
      findRefreshToken,
      revokeRefreshToken,
      rotate,
      revokeSession,
    } as unknown as SessionRepository,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.dbTransaction.mockImplementation(
      (callback: (transaction: TransactionClient) => Promise<unknown>) =>
        callback(tx),
    );
    findRefreshToken.mockResolvedValue(structuredClone(storedToken));
    revokeRefreshToken.mockResolvedValue(true);
    rotate.mockResolvedValue(undefined);
    revokeSession.mockResolvedValue(undefined);
    findById.mockResolvedValue({
      id: "user-id",
      email: "person@example.com",
      emailVerifiedAt: null,
    });
    mocks.hashRefreshToken.mockImplementation((token: string) => `hash:${token}`);
    mocks.generateRefreshToken.mockReturnValue("next-refresh-token");
    mocks.signAccessToken.mockResolvedValue("access-token");
  });

  it("revokes the current refresh token and returns a new auth token pair", async () => {
    const result = await authService.rotateToken("current-refresh-token");

    expect(findRefreshToken).toHaveBeenCalledWith("hash:current-refresh-token", tx);
    expect(revokeRefreshToken).toHaveBeenCalledWith("refresh-token-id", tx);
    expect(rotate).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: "session-id",
        refreshTokenHash: "hash:next-refresh-token",
        expiresAt: expect.any(Date),
      }),
      tx,
    );
    expect(mocks.signAccessToken).toHaveBeenCalledWith(
      { sub: "user-id", sid: "session-id" },
      expect.objectContaining({
        secret: "test-secret",
        expiresAt: expect.any(Date),
      }),
    );
    expect(result).toMatchObject({
      accessToken: { token: "access-token", expiresAt: expect.any(Date) },
      refreshToken: "next-refresh-token",
    });
  });

  it("rejects an unknown refresh token", async () => {
    findRefreshToken.mockResolvedValue(null);

    await expect(authService.rotateToken("unknown-token")).rejects.toBeInstanceOf(
      InvalidRefreshTokenError,
    );
    expect(revokeRefreshToken).not.toHaveBeenCalled();
    expect(rotate).not.toHaveBeenCalled();
  });

  it("rejects a revoked refresh token", async () => {
    findRefreshToken.mockResolvedValue({
      ...structuredClone(storedToken),
      revokedAt: new Date(),
    });

    await expect(authService.rotateToken("revoked-token")).rejects.toBeInstanceOf(
      RevokedRefreshTokenError,
    );
  });

  it("rejects a revoked session", async () => {
    findRefreshToken.mockResolvedValue({
      ...structuredClone(storedToken),
      session: { ...structuredClone(storedToken.session), revokedAt: new Date() },
    });

    await expect(authService.rotateToken("current-token")).rejects.toBeInstanceOf(
      RevokedSessionError,
    );
  });

  it("rejects an expired session", async () => {
    findRefreshToken.mockResolvedValue({
      ...structuredClone(storedToken),
      session: {
        ...structuredClone(storedToken.session),
        expiresAt: new Date(Date.now() - 1),
      },
    });

    await expect(authService.rotateToken("current-token")).rejects.toBeInstanceOf(
      ExpiredSessionError,
    );
  });

  it("rejects a refresh token belonging to a deleted user", async () => {
    findRefreshToken.mockResolvedValue({
      ...structuredClone(storedToken),
      session: {
        ...structuredClone(storedToken.session),
        user: { deletedAt: new Date() },
      },
    });

    await expect(authService.rotateToken("current-token")).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    expect(revokeRefreshToken).not.toHaveBeenCalled();
  });

  it("rejects a refresh token revoked concurrently", async () => {
    revokeRefreshToken.mockResolvedValue(false);

    await expect(authService.rotateToken("current-token")).rejects.toBeInstanceOf(
      RevokedRefreshTokenError,
    );
    expect(rotate).not.toHaveBeenCalled();
  });

  it("logs out by revoking the session", async () => {
    await authService.logout("session-id");

    expect(mocks.dbTransaction).toHaveBeenCalledOnce();
    expect(revokeSession).toHaveBeenCalledWith("session-id", tx);
  });

  it("returns the authenticated user's email and verification timestamp", async () => {
    const verifiedAt = new Date("2026-01-01T00:00:00.000Z");
    findById.mockResolvedValue({
      id: "user-id",
      email: "person@example.com",
      emailVerifiedAt: verifiedAt,
    });

    await expect(authService.authMe("user-id")).resolves.toEqual({
      email: "person@example.com",
      emailVerifiedAt: verifiedAt,
    });
    expect(findById).toHaveBeenCalledWith("user-id");
  });

  it("rejects auth me when the user no longer exists", async () => {
    findById.mockResolvedValue(null);

    await expect(authService.authMe("missing-user")).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
  });
});
