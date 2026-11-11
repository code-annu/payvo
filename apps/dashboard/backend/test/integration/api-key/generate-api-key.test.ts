import { prisma } from "@payvo/database";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../../../src/app.js";
import { AuthenticatedUserFactory } from "../../factory/authenticated-user.factory.js";
import { MerchantFactory } from "../../factory/merchant.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("POST /api/merchants/:merchantId/api-keys", () => {
  beforeEach(async () => setupDb());

  it("generates an API key for an owned merchant and stores only its hash", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);

    const response = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      message: "API key generated successfully",
      data: {
        id: expect.any(String),
        keyId: expect.any(String),
        keySecret: expect.any(String),
        status: "ACTIVE",
        graceEndsAt: null,
        revokedAt: null,
        lastUsedAt: null,
      },
    });
    const stored = await prisma.apiKey.findUniqueOrThrow({
      where: { id: response.body.data.id },
    });
    expect(stored.merchantId).toBe(merchant.id);
    expect(stored.keyId).toBe(response.body.data.keyId);
    expect(stored.secretHash).not.toBe(response.body.data.keySecret);
    expect(
      await prisma.apiKey.count({ where: { merchantId: merchant.id } }),
    ).toBe(1);
  });

  it("rejects generating a second active key", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);
    await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(201);

    const response = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(409);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "ACTIVE_API_KEY_ALREADY_EXISTS" },
    });
    expect(
      await prisma.apiKey.count({ where: { merchantId: merchant.id } }),
    ).toBe(1);
  });

  it("does not generate a key for another user's merchant", async () => {
    const owner = await AuthenticatedUserFactory.create();
    const otherUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(owner.userId);

    const response = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${otherUser.accessToken}`)
      .expect(404);

    expect(response.body.error.code).toBe("MERCHANT_NOT_FOUND");
    expect(await prisma.apiKey.count()).toBe(0);
  });

  it("validates the merchant ID and requires authentication", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const invalid = await request(app)
      .post("/api/merchants/not-a-uuid/api-keys")
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(400);
    expect(invalid.body.error.code).toBe("BAD_REQUEST");

    const unauthenticated = await request(app)
      .post(`/api/merchants/${randomUUID()}/api-keys`)
      .expect(401);
    expect(unauthenticated.body.error.code).toBe("MISSING_ACCESS_TOKEN");
  });
});
