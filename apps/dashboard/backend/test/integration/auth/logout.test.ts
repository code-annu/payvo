import { authConfig } from "@payvo/config/auth";
import { prisma } from "@payvo/database";
import { verifyAccessToken } from "@payvo/shared/auth";
import request from "supertest";
import { app } from "../../../src/app.js";
import { getAuthUser } from "../../helper/auth.helper.js";
import { setupDb } from "../../helper/setupDb.js";

describe("POST /api/auth/logout", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("revokes the authenticated session and its refresh tokens", async () => {
    const authUser = await getAuthUser();
    const payload = await verifyAccessToken(
      authUser.accessToken.token,
      authConfig.accessToken.secret,
    );

    const response = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${authUser.accessToken.token}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Logged out successfully",
    });
    expect(response.headers["set-cookie"]).toEqual(
      expect.arrayContaining([expect.stringContaining("refreshToken=")]),
    );

    const session = await prisma.userSession.findUniqueOrThrow({
      where: { id: payload.sid },
      include: { refreshTokens: true },
    });
    expect(session.revokedAt).not.toBeNull();
    expect(session.refreshTokens.length).toBeGreaterThan(0);
    expect(session.refreshTokens.every((token) => token.revokedAt !== null)).toBe(
      true,
    );
  });

  it("clears the refresh token cookie after logout", async () => {
    const authUser = await getAuthUser();

    const response = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${authUser.accessToken.token}`)
      .expect(200);

    expect(response.headers["set-cookie"]).toEqual(
      expect.arrayContaining([
        expect.stringMatching(
          /refreshToken=.*(?:Max-Age=0|Expires=Thu, 01 Jan 1970)/i,
        ),
      ]),
    );
  });

  it("rejects logout without an access token", async () => {
    const response = await request(app).post("/api/auth/logout").expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "MISSING_ACCESS_TOKEN" },
    });
  });

  it("rejects logout with an invalid access token", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", "Bearer invalid-token")
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "INVALID_ACCESS_TOKEN" },
    });
  });
});
