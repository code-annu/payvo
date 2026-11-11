import { prisma } from "@payvo/database";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../../../src/app.js";
import { AuthenticatedUserFactory } from "../../factory/authenticated-user.factory.js";
import { MerchantFactory } from "../../factory/merchant.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("GET /api/merchants/:merchantId/api-keys/active", () => {
  beforeEach(async () => setupDb());

  it("returns the active API key without exposing its secret", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);
    const generated = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(201);

    const response = await request(app)
      .get(`/api/merchants/${merchant.id}/api-keys/active`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Active API key retrieved successfully",
      data: {
        id: generated.body.data.id,
        keyId: generated.body.data.keyId,
        keySecret: null,
        status: "ACTIVE",
        graceEndsAt: null,
        revokedAt: null,
        lastUsedAt: null,
      },
    });
    expect(response.body.data).not.toHaveProperty("secretHash");
  });

  it("returns not found when there is no active API key", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);

    const response = await request(app)
      .get(`/api/merchants/${merchant.id}/api-keys/active`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(404);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "NO_ACTIVE_API_KEY" },
    });
  });

  it("enforces merchant ownership, validates the ID, and requires authentication", async () => {
    const owner = await AuthenticatedUserFactory.create();
    const otherUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(owner.userId);

    const forbidden = await request(app)
      .get(`/api/merchants/${merchant.id}/api-keys/active`)
      .set("Authorization", `Bearer ${otherUser.accessToken}`)
      .expect(404);
    expect(forbidden.body.error.code).toBe("MERCHANT_NOT_FOUND");

    const invalid = await request(app)
      .get("/api/merchants/not-a-uuid/api-keys/active")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .expect(400);
    expect(invalid.body.error.code).toBe("BAD_REQUEST");

    const unauthenticated = await request(app)
      .get(`/api/merchants/${randomUUID()}/api-keys/active`)
      .expect(401);
    expect(unauthenticated.body.error.code).toBe("MISSING_ACCESS_TOKEN");
    expect(await prisma.apiKey.count()).toBe(0);
  });
});
