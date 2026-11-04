import { prisma } from "@payvo/database";
import { verifyAccessToken } from "@payvo/shared/auth";
import { authConfig } from "@payvo/config/auth";
import request from "supertest";
import { app } from "../../../src/app.js";
import { SessionFactory } from "../../factory/session.factory.js";
import { getAuthUser } from "../../helper/auth.helper.js";
import { setupDb } from "../../helper/setupDb.js";

async function createProfile(userId: string) {
  await prisma.supportedLanguage.create({
    data: { code: "en", name: "English" },
  });
  await prisma.supportedCurrency.create({
    data: { code: "USD", name: "US Dollar", minorUnit: 2 },
  });
  return prisma.userProfile.create({
    data: {
      userId,
      fullname: "Taylor Example",
      preferredLanguageCode: "en",
      preferredCurrencyCode: "USD",
    },
  });
}

describe("DELETE /api/account", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("revokes sessions, soft deletes the user, and hard deletes their profile", async () => {
    const authUser = await getAuthUser();
    const payload = await verifyAccessToken(
      authUser.accessToken.token,
      authConfig.accessToken.secret,
    );
    const profile = await createProfile(payload.sub);

    const response = await request(app)
      .delete("/api/account")
      .set("Authorization", `Bearer ${authUser.accessToken.token}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Account deleted successfully",
    });
    expect(response.headers["set-cookie"]).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/refreshToken=.*(?:Max-Age=0|Expires=Thu, 01 Jan 1970)/i),
      ]),
    );

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: payload.sub },
      include: { sessions: { include: { refreshTokens: true } } },
    });
    expect(user.deletedAt).not.toBeNull();
    expect(user.sessions).toHaveLength(1);
    expect(user.sessions[0]!.revokedAt).toEqual(user.deletedAt);
    expect(user.sessions[0]!.refreshTokens).toHaveLength(1);
    expect(user.sessions[0]!.refreshTokens[0]!.revokedAt).toEqual(user.deletedAt);
    expect(
      await prisma.userProfile.findUnique({ where: { userId: profile.userId } }),
    ).toBeNull();
  });

  it("deletes the account when some sessions and refresh tokens were already revoked", async () => {
    const authUser = await getAuthUser();
    const payload = await verifyAccessToken(
      authUser.accessToken.token,
      authConfig.accessToken.secret,
    );
    await createProfile(payload.sub);

    const revokedAt = new Date(Date.now() - 60_000);
    const revokedSession = await SessionFactory.create(payload.sub);
    await prisma.userSession.update({
      where: { id: revokedSession.id },
      data: { revokedAt },
    });
    await prisma.refreshToken.update({
      where: { id: revokedSession.refreshTokens[0]!.id },
      data: { revokedAt },
    });

    const response = await request(app)
      .delete("/api/account")
      .set("Authorization", `Bearer ${authUser.accessToken.token}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    const sessions = await prisma.userSession.findMany({
      where: { userId: payload.sub },
      include: { refreshTokens: true },
    });
    expect(sessions).toHaveLength(2);
    expect(sessions.every((session) => session.revokedAt !== null)).toBe(true);
    expect(
      sessions.every((session) =>
        session.refreshTokens.every((token) => token.revokedAt !== null),
      ),
    ).toBe(true);
    const previouslyRevoked = sessions.find(
      (session) => session.id === revokedSession.id,
    )!;
    expect(previouslyRevoked.revokedAt).toEqual(revokedAt);
    expect(previouslyRevoked.refreshTokens[0]!.revokedAt).toEqual(revokedAt);
  });

  it("returns profile not found without revoking sessions when the profile is missing", async () => {
    const authUser = await getAuthUser();
    const payload = await verifyAccessToken(
      authUser.accessToken.token,
      authConfig.accessToken.secret,
    );

    const response = await request(app)
      .delete("/api/account")
      .set("Authorization", `Bearer ${authUser.accessToken.token}`)
      .expect(404);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "PROFILE_NOT_FOUND" },
    });
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: payload.sub },
      include: { sessions: true },
    });
    expect(user.deletedAt).toBeNull();
    expect(user.sessions[0]!.revokedAt).toBeNull();
  });

  it("requires authentication", async () => {
    const response = await request(app).delete("/api/account").expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "MISSING_ACCESS_TOKEN" },
    });
  });
});
