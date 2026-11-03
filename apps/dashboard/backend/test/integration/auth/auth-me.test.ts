import { authConfig } from "@payvo/config/auth";
import { prisma } from "@payvo/database";
import { verifyAccessToken } from "@payvo/shared/auth";
import request from "supertest";
import { app } from "../../../src/app.js";
import { getAuthUser } from "../../helper/auth.helper.js";
import { setupDb } from "../../helper/setupDb.js";

describe("GET /api/auth/me", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("returns the authenticated user's email and verification timestamp", async () => {
    const authUser = await getAuthUser();
    const payload = await verifyAccessToken(
      authUser.accessToken.token,
      authConfig.accessToken.secret,
    );
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: payload.sub },
    });

    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${authUser.accessToken.token}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Authenticated user retrieved successfully",
      data: {
        email: user.email,
        emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
      },
    });
  });

  it("rejects auth me without an access token", async () => {
    const response = await request(app).get("/api/auth/me").expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "MISSING_ACCESS_TOKEN" },
    });
  });

  it("rejects auth me with an invalid access token", async () => {
    const response = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer invalid-token")
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "INVALID_ACCESS_TOKEN" },
    });
  });
});
