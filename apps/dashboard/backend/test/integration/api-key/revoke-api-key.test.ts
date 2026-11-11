import { prisma } from "@payvo/database";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../../../src/app.js";
import { AuthenticatedUserFactory } from "../../factory/authenticated-user.factory.js";
import { MerchantFactory } from "../../factory/merchant.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("DELETE /api/merchants/:merchantId/api-keys/:apiKeyId", () => {
  beforeEach(async () => setupDb());

  it("revokes an API key belonging to the merchant", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);
    const generated = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(201);

    const response = await request(app)
      .delete(
        `/api/merchants/${merchant.id}/api-keys/${generated.body.data.id}`,
      )
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "API key revoked successfully",
      data: {
        id: generated.body.data.id,
        keyId: generated.body.data.keyId,
        keySecret: null,
        status: "REVOKED",
        graceEndsAt: null,
      },
    });
    expect(response.body.data).not.toHaveProperty("secretHash");

    const storedKey = await prisma.apiKey.findUniqueOrThrow({
      where: { id: generated.body.data.id },
    });
    expect(storedKey.status).toBe("REVOKED");
    expect(storedKey.revokedAt).toBeInstanceOf(Date);
    expect(storedKey.graceEndsAt).toBeNull();
  });

  it("returns not found when the key does not belong to the merchant", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);
    const otherMerchant = await MerchantFactory.create(authUser.userId);
    const generated = await request(app)
      .post(`/api/merchants/${otherMerchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(201);

    const response = await request(app)
      .delete(
        `/api/merchants/${merchant.id}/api-keys/${generated.body.data.id}`,
      )
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(404);

    expect(response.body.error.code).toBe("API_KEY_NOT_FOUND");
    expect(
      await prisma.apiKey.findUniqueOrThrow({
        where: { id: generated.body.data.id },
      }),
    ).toMatchObject({ status: "ACTIVE", revokedAt: null });
  });

  it("rejects an already revoked key", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);
    const generated = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(201);
    await request(app)
      .delete(
        `/api/merchants/${merchant.id}/api-keys/${generated.body.data.id}`,
      )
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(200);

    const response = await request(app)
      .delete(
        `/api/merchants/${merchant.id}/api-keys/${generated.body.data.id}`,
      )
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(404);

    expect(response.body.error.code).toBe("API_KEY_NOT_FOUND");
  });

  it("validates both IDs, enforces ownership, and requires authentication", async () => {
    const owner = await AuthenticatedUserFactory.create();
    const otherUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(owner.userId);
    const generated = await request(app)
      .post(`/api/merchants/${merchant.id}/api-keys`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .expect(201);

    const invalidMerchant = await request(app)
      .delete(`/api/merchants/not-a-uuid/api-keys/${generated.body.data.id}`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .expect(400);
    expect(invalidMerchant.body.error.code).toBe("BAD_REQUEST");

    const invalidApiKey = await request(app)
      .delete(`/api/merchants/${merchant.id}/api-keys/not-a-uuid`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .expect(400);
    expect(invalidApiKey.body.error.code).toBe("BAD_REQUEST");

    const forbidden = await request(app)
      .delete(
        `/api/merchants/${merchant.id}/api-keys/${generated.body.data.id}`,
      )
      .set("Authorization", `Bearer ${otherUser.accessToken}`)
      .expect(404);
    expect(forbidden.body.error.code).toBe("MERCHANT_NOT_FOUND");

    const unauthenticated = await request(app)
      .delete(`/api/merchants/${merchant.id}/api-keys/${randomUUID()}`)
      .expect(401);
    expect(unauthenticated.body.error.code).toBe("MISSING_ACCESS_TOKEN");
    expect(
      await prisma.apiKey.findUniqueOrThrow({
        where: { id: generated.body.data.id },
      }),
    ).toMatchObject({ status: "ACTIVE", revokedAt: null });
  });
});
