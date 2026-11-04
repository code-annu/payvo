import type { TransactionClient } from "@payvo/database";
import { injectable } from "inversify";

@injectable()
export class SessionRepository {
  async revokeUserSessions(
    userId: string,
    revokedAt: Date,
    db: TransactionClient,
  ): Promise<void> {
    await db.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt },
    });
    await db.refreshToken.updateMany({
      where: { session: { userId }, revokedAt: null },
      data: { revokedAt },
    });
  }

  async revokeSession(sessionId: string, db: TransactionClient): Promise<void> {
    const revokedAt = new Date();
    await db.userSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt },
    });
    await db.refreshToken.updateMany({
      where: { sessionId, revokedAt: null },
      data: { revokedAt },
    });
  }

  async findRefreshToken(tokenHash: string, db: TransactionClient) {
    return db.refreshToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        revokedAt: true,
        session: {
          select: {
            id: true,
            userId: true,
            revokedAt: true,
            expiresAt: true,
            user: { select: { deletedAt: true } },
          },
        },
      },
    });
  }

  async revokeRefreshToken(
    id: string,
    db: TransactionClient,
  ): Promise<boolean> {
    const result = await db.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return result.count === 1;
  }

  async rotate(
    input: { sessionId: string; refreshTokenHash: string; expiresAt: Date },
    db: TransactionClient,
  ): Promise<void> {
    await db.userSession.update({
      where: { id: input.sessionId },
      data: {
        expiresAt: input.expiresAt,
        refreshTokens: { create: { tokenHash: input.refreshTokenHash } },
      },
    });
  }

  async create(
    input: {
      userId: string;
      userAgent: string | null;
      ipAddress: string | null;
      expiresAt: Date;
      refreshTokenHash: string;
    },
    db: TransactionClient,
  ): Promise<{ id: string }> {
    return db.userSession.create({
      data: {
        userId: input.userId,
        userAgent: input.userAgent,
        ipAddress: input.ipAddress,
        expiresAt: input.expiresAt,
        refreshTokens: { create: { tokenHash: input.refreshTokenHash } },
      },
      select: { id: true },
    });
  }
}
