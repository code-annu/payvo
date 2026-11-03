import { prisma } from "@payvo/database";
import { hashRefreshToken } from "@payvo/shared/auth";
import request from "supertest";
import { app } from "../../../src/app.js";
import { SessionFactory } from "../../factory/session.factory.js";
import { UserFactory } from "../../factory/user.factory.js";
import { getAuthUser } from "../../helper/auth.helper.js";
import { setupDb } from "../../helper/setupDb.js";

describe("POST /api/auth/rotate-token", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("rotates a refresh token and returns a new access token and cookie", async () => {
    const authUser = await getAuthUser();
    const oldRefreshToken = authUser.refreshToken;

    const response = await request(app)
      .post("/api/auth/rotate-token")
      .set("Cookie", `refreshToken=${oldRefreshToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Tokens rotated successfully",
      data: { accessToken: expect.any(String), expiresAt: expect.any(String) },
    });
    const cookies = response.headers["set-cookie"] as any as string[];
    expect(cookies).toEqual(
      expect.arrayContaining([expect.stringContaining("refreshToken=")]),
    );
    const newRefreshToken = decodeURIComponent(
      cookies
        .find((cookie) => cookie.startsWith("refreshToken="))!
        .split(";")[0]!
        .slice("refreshToken=".length),
    );
    expect(newRefreshToken).not.toBe(oldRefreshToken);

    const oldTokenRecord = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashRefreshToken(oldRefreshToken) },
    });
    const updatedTokens = await prisma.refreshToken.findMany({
      where: { sessionId: oldTokenRecord.sessionId },
    });
    expect(updatedTokens).toHaveLength(2);
    const rotatedOldToken = updatedTokens.find(
      (refreshToken) =>
        refreshToken.tokenHash === hashRefreshToken(oldRefreshToken),
    );
    const newTokenRecord = updatedTokens.find(
      (refreshToken) =>
        refreshToken.tokenHash === hashRefreshToken(newRefreshToken),
    );
    expect(rotatedOldToken).toBeDefined();
    expect(rotatedOldToken!.revokedAt).not.toBeNull();
    expect(newTokenRecord).toBeDefined();
    expect(newTokenRecord!.revokedAt).toBeNull();
  });

  it("allows only one of two concurrent requests to rotate the same token", async () => {
    const authUser = await getAuthUser();

    const responses = await Promise.all([
      request(app)
        .post("/api/auth/rotate-token")
        .set("Cookie", `refreshToken=${authUser.refreshToken}`),
      request(app)
        .post("/api/auth/rotate-token")
        .set("Cookie", `refreshToken=${authUser.refreshToken}`),
    ]);

    const successfulResponses = responses.filter(
      (response) => response.status === 200,
    );
    const rejectedResponses = responses.filter(
      (response) => response.status === 401,
    );
    expect(successfulResponses).toHaveLength(1);
    expect(rejectedResponses).toHaveLength(1);
    expect(rejectedResponses[0]!.body).toMatchObject({
      success: false,
      error: { code: "REVOKED_REFRESH_TOKEN" },
    });

    const tokenRecords = await prisma.refreshToken.findMany({
      where: { tokenHash: hashRefreshToken(authUser.refreshToken) },
    });
    expect(tokenRecords).toHaveLength(1);
    expect(tokenRecords[0]!.revokedAt).not.toBeNull();
  });

  it("rejects a request without a refresh token cookie", async () => {
    const response = await request(app)
      .post("/api/auth/rotate-token")
      .expect(400);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "BAD_REQUEST" },
    });
  });

  it("rejects an unknown refresh token", async () => {
    const response = await request(app)
      .post("/api/auth/rotate-token")
      .set("Cookie", "refreshToken=unknown-refresh-token")
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "INVALID_REFRESH_TOKEN" },
    });
  });

  it("rejects a revoked refresh token", async () => {
    const user = await UserFactory.create();
    const oldRefreshToken = "revoked-refresh-token";
    const session = await SessionFactory.create(user.id, {
      refreshTokenHash: hashRefreshToken(oldRefreshToken),
    });
    await prisma.refreshToken.updateMany({
      where: { sessionId: session.id },
      data: { revokedAt: new Date() },
    });

    const response = await request(app)
      .post("/api/auth/rotate-token")
      .set("Cookie", `refreshToken=${oldRefreshToken}`)
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "REVOKED_REFRESH_TOKEN" },
    });
  });

  it("rejects a revoked session", async () => {
    const user = await UserFactory.create();
    const oldRefreshToken = "session-revoked-refresh-token";
    const session = await SessionFactory.create(user.id, {
      refreshTokenHash: hashRefreshToken(oldRefreshToken),
    });
    await prisma.userSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const response = await request(app)
      .post("/api/auth/rotate-token")
      .set("Cookie", `refreshToken=${oldRefreshToken}`)
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "REVOKED_SESSION" },
    });
  });

  it("rejects an expired session", async () => {
    const user = await UserFactory.create();
    const oldRefreshToken = "expired-session-refresh-token";
    await SessionFactory.create(user.id, {
      refreshTokenHash: hashRefreshToken(oldRefreshToken),
      expiresAt: new Date(Date.now() - 1),
    });

    const response = await request(app)
      .post("/api/auth/rotate-token")
      .set("Cookie", `refreshToken=${oldRefreshToken}`)
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "EXPIRED_SESSION" },
    });
  });

  it("rejects a refresh token for a deleted user", async () => {
    const user = await UserFactory.create();
    const oldRefreshToken = "deleted-user-refresh-token";
    await SessionFactory.create(user.id, {
      refreshTokenHash: hashRefreshToken(oldRefreshToken),
    });
    await prisma.user.update({
      where: { id: user.id },
      data: { deletedAt: new Date() },
    });

    const response = await request(app)
      .post("/api/auth/rotate-token")
      .set("Cookie", `refreshToken=${oldRefreshToken}`)
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "INVALID_CREDENTIALS" },
    });
  });
});
