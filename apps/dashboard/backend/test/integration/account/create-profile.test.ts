import { prisma } from "@payvo/database";
import { authConfig } from "@payvo/config/auth";
import { signAccessToken } from "@payvo/shared/auth";
import request from "supertest";
import { app } from "../../../src/app.js";
import { setupDb } from "../../helper/setupDb.js";
import { SessionFactory } from "../../factory/session.factory.js";
import { UserFactory } from "../../factory/user.factory.js";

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

  return { token };
}

describe("POST /api/account/profile", () => {
  beforeEach(async () => {
    await setupDb();
    await prisma.supportedLanguage.create({
      data: { code: "en", name: "English" },
    });
  });

  it("creates and returns the authenticated user's profile", async () => {
    const authUser = await createAuthenticatedUser();
    const response = await request(app)
      .post("/api/account/profile")
      .set("Authorization", `Bearer ${authUser.token}`)
      .send({
        fullname: "Taylor Example",
        phoneNumber: "+15551234567",
        companyName: "Example Co",
        profilePictureUrl: "https://example.com/avatar.png",
        preferredLanguageCode: "en",
        theme: "DARK",
      })
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      message: "User profile created successfully",
      data: {
        userId: expect.any(String),
        fullname: "Taylor Example",
        phoneNumber: "+15551234567",
        phoneVerifiedAt: null,
        companyName: "Example Co",
        profilePictureUrl: "https://example.com/avatar.png",
        preferredLanguageCode: "en",
        theme: "DARK",
      },
    });
    expect(await prisma.userProfile.count()).toBe(1);
  });

  it("rejects a second profile for the same authenticated user", async () => {
    const authUser = await createAuthenticatedUser();
    const body = {
      fullname: "Taylor Example",
      preferredLanguageCode: "en",
      theme: "SYSTEM",
    };

    await request(app)
      .post("/api/account/profile")
      .set("Authorization", `Bearer ${authUser.token}`)
      .send(body)
      .expect(201);

    const response = await request(app)
      .post("/api/account/profile")
      .set("Authorization", `Bearer ${authUser.token}`)
      .send(body)
      .expect(409);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "PROFILE_ALREADY_EXISTS" },
    });
    expect(await prisma.userProfile.count()).toBe(1);
  });

  it("requires authentication", async () => {
    const response = await request(app)
      .post("/api/account/profile")
      .send({})
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "MISSING_ACCESS_TOKEN" },
    });
  });

  it("rejects invalid profile fields", async () => {
    const authUser = await createAuthenticatedUser();
    const response = await request(app)
      .post("/api/account/profile")
      .set("Authorization", `Bearer ${authUser.token}`)
      .send({
        fullname: "Al",
        preferredLanguageCode: "en",
        theme: "BLUE",
      })
      .expect(400);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "BAD_REQUEST" },
    });
    expect(await prisma.userProfile.count()).toBe(0);
  });

  it("rejects country and currency codes from the profile request", async () => {
    const authUser = await createAuthenticatedUser();
    const response = await request(app)
      .post("/api/account/profile")
      .set("Authorization", `Bearer ${authUser.token}`)
      .send({
        fullname: "Taylor Example",
        preferredLanguageCode: "en",
        preferredCurrencyCode: "INR",
        countryCode: "IN",
        theme: "SYSTEM",
      })
      .expect(400);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "BAD_REQUEST" },
    });
    expect(await prisma.userProfile.count()).toBe(0);
  });
});
