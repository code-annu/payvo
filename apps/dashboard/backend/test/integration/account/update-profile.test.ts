import { authConfig } from "@payvo/config/auth";
import { prisma } from "@payvo/database";
import { signAccessToken } from "@payvo/shared/auth";
import request from "supertest";
import { app } from "../../../src/app.js";
import { SessionFactory } from "../../factory/session.factory.js";
import { UserFactory } from "../../factory/user.factory.js";
import { setupDb } from "../../helper/setupDb.js";

async function createAuthenticatedUser() {
  const user = await UserFactory.create();
  const session = await SessionFactory.create(user.id);
  const token = await signAccessToken(
    { sub: user.id, sid: session.id },
    {
      secret: authConfig.accessToken.secret,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    },
  );
  return { userId: user.id, token };
}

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
      phoneNumber: "+15551234567",
      companyName: "Example Co",
      profilePictureUrl: "https://example.com/avatar.png",
      preferredLanguageCode: "en",
      preferredCurrencyCode: "USD",
      theme: "DARK",
    },
  });
}

describe("PATCH /api/account/profile", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("updates the authenticated user's profile and returns the updated profile", async () => {
    const authUser = await createAuthenticatedUser();
    await createProfile(authUser.userId);

    const response = await request(app)
      .patch("/api/account/profile")
      .set("Authorization", `Bearer ${authUser.token}`)
      .send({ fullname: "Taylor Updated", companyName: null })
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "User profile updated successfully",
      data: {
        userId: authUser.userId,
        fullname: "Taylor Updated",
        phoneNumber: "+15551234567",
        companyName: null,
        profilePictureUrl: "https://example.com/avatar.png",
        preferredLanguageCode: "en",
        preferredCurrencyCode: "USD",
        theme: "DARK",
      },
    });

    const storedProfile = await prisma.userProfile.findUniqueOrThrow({
      where: { userId: authUser.userId },
    });
    expect(storedProfile.fullname).toBe("Taylor Updated");
    expect(storedProfile.companyName).toBeNull();
  });

  it("returns not found when the authenticated user has no profile", async () => {
    const authUser = await createAuthenticatedUser();

    const response = await request(app)
      .patch("/api/account/profile")
      .set("Authorization", `Bearer ${authUser.token}`)
      .send({ fullname: "Taylor Updated" })
      .expect(404);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "PROFILE_NOT_FOUND" },
    });
  });

  it("requires authentication", async () => {
    const response = await request(app)
      .patch("/api/account/profile")
      .send({ fullname: "Taylor Updated" })
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "MISSING_ACCESS_TOKEN" },
    });
  });

  it.each([{}, { fullname: "Al" }, { theme: "BLUE" }, { extra: true }])(
    "rejects invalid update input %#",
    async (body) => {
      const authUser = await createAuthenticatedUser();

      const response = await request(app)
        .patch("/api/account/profile")
        .set("Authorization", `Bearer ${authUser.token}`)
        .send(body)
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: { code: "BAD_REQUEST" },
      });
      expect(await prisma.userProfile.count()).toBe(0);
    },
  );
});
