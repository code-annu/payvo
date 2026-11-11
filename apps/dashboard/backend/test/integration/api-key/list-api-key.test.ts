import { prisma } from "@payvo/database";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../../../src/app.js";
import { AuthenticatedUserFactory } from "../../factory/authenticated-user.factory.js";
import { MerchantFactory } from "../../factory/merchant.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("GET /api/merchants/:merchantId/api-keys", () => {
  beforeEach(async () => setupDb());

  it("lists the merchant's API keys without exposing their secrets", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);
    const first = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(201);
    await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys/rotate`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .send({ oldKeyRevokeStrategy: "IMMEDIATELY" })
      .expect(201);

    const response = await request(app)
      .get(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "API keys retrieved successfully",
      data: expect.arrayContaining([
        expect.objectContaining({
          id: first.body.data.id,
          keyId: first.body.data.keyId,
          keySecret: null,
          status: "REVOKED",
        }),
        expect.objectContaining({ status: "ACTIVE", keySecret: null }),
      ]),
    });
    expect(response.body.data).toHaveLength(2);
    for (const apiKey of response.body.data) {
      expect(apiKey).not.toHaveProperty("secretHash");
    }
    expect(await prisma.apiKey.count({ where: { merchantId: merchant.id } })).toBe(2);
  });

  it("returns an empty list when the merchant has no API keys", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);

    const response = await request(app)
      .get(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "API keys retrieved successfully",
      data: [],
    });
  });

  it("enforces merchant ownership, validates the ID, and requires authentication", async () => {
    const owner = await AuthenticatedUserFactory.create();
    const otherUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(owner.userId);

    const forbidden = await request(app)
      .get(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${otherUser.accessToken}`)
      .expect(404);
    expect(forbidden.body.error.code).toBe("MERCHANT_NOT_FOUND");

    const invalid = await request(app)
      .get("/api/merchants/not-a-uuid/api-keys")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .expect(400);
    expect(invalid.body.error.code).toBe("BAD_REQUEST");

    const unauthenticated = await request(app)
      .get(`/api/merchants/${randomUUID()}/api-keys`)
      .expect(401);
    expect(unauthenticated.body.error.code).toBe("MISSING_ACCESS_TOKEN");
    expect(await prisma.apiKey.count()).toBe(0);
  });
});
