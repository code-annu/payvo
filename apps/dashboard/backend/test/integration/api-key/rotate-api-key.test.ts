import { prisma } from "@payvo/database";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../../../src/app.js";
import { AuthenticatedUserFactory } from "../../factory/authenticated-user.factory.js";
import { MerchantFactory } from "../../factory/merchant.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("POST /api/merchants/:merchantId/api-keys/rotate", () => {
  beforeEach(async () => setupDb());

  it("rotates immediately and revokes the previous key", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);
    const original = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(201);

    const response = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys/rotate`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .send({ oldKeyRevokeStrategy: "IMMEDIATELY" })
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      message: "API key rotated successfully",
      data: {
        id: expect.any(String),
        keyId: expect.any(String),
        keySecret: expect.any(String),
        status: "ACTIVE",
      },
    });
    expect(response.body.data.id).not.toBe(original.body.data.id);

    const oldKey = await prisma.apiKey.findUniqueOrThrow({
      where: { id: original.body.data.id },
    });
    const newKey = await prisma.apiKey.findUniqueOrThrow({
      where: { id: response.body.data.id },
    });
    expect(oldKey.status).toBe("REVOKED");
    expect(oldKey.revokedAt).toBeInstanceOf(Date);
    expect(oldKey.graceEndsAt).toBeNull();
    expect(newKey.status).toBe("ACTIVE");
    expect(newKey.secretHash).not.toBe(response.body.data.keySecret);
    expect(
      await prisma.apiKey.count({ where: { merchantId: merchant.id } }),
    ).toBe(2);
  });

  it("places the previous key in a 24-hour grace period", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);
    const original = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(201);
    const beforeRotation = Date.now();

    const response = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys/rotate`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .send({ oldKeyRevokeStrategy: "24_HOURS" })
      .expect(201);

    const oldKey = await prisma.apiKey.findUniqueOrThrow({
      where: { id: original.body.data.id },
    });
    expect(oldKey.status).toBe("GRACE_PERIOD");
    expect(oldKey.revokedAt).toBeNull();
    expect(oldKey.graceEndsAt).toBeInstanceOf(Date);
    expect(oldKey.graceEndsAt!.getTime()).toBeGreaterThanOrEqual(
      beforeRotation + 24 * 60 * 60 * 1000 - 1000,
    );
    expect(oldKey.graceEndsAt!.getTime()).toBeLessThanOrEqual(
      Date.now() + 24 * 60 * 60 * 1000 + 1000,
    );
    expect(response.body.data.status).toBe("ACTIVE");
  });

  it("rejects rotation when there is no active API key", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);

    const response = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys/rotate`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .send({ oldKeyRevokeStrategy: "IMMEDIATELY" })
      .expect(404);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "NO_ACTIVE_API_KEY" },
    });
    expect(
      await prisma.apiKey.count({ where: { merchantId: merchant.id } }),
    ).toBe(0);
  });

  it("validates the strategy, enforces merchant ownership, and requires authentication", async () => {
    const owner = await AuthenticatedUserFactory.create();
    const otherUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(owner.userId);

    const invalidBody = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys/rotate`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ oldKeyRevokeStrategy: "SOMEDAY" })
      .expect(400);
    expect(invalidBody.body.error.code).toBe("BAD_REQUEST");

    const forbidden = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys/rotate`)
      .set("Authorization", `Bearer ${otherUser.accessToken}`)
      .send({ oldKeyRevokeStrategy: "IMMEDIATELY" })
      .expect(404);
    expect(forbidden.body.error.code).toBe("MERCHANT_NOT_FOUND");

    const invalidMerchant = await request(app)
      .post("/api/merchants/not-a-uuid/api-keys/rotate")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ oldKeyRevokeStrategy: "IMMEDIATELY" })
      .expect(400);
    expect(invalidMerchant.body.error.code).toBe("BAD_REQUEST");

    const unauthenticated = await request(app)
      .post(`/api/merchants/${randomUUID()}/api-keys/rotate`)
      .send({ oldKeyRevokeStrategy: "IMMEDIATELY" })
      .expect(401);
    expect(unauthenticated.body.error.code).toBe("MISSING_ACCESS_TOKEN");
    expect(await prisma.apiKey.count()).toBe(0);
  });
});
