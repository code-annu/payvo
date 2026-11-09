import { randomUUID } from "node:crypto";
import { prisma } from "@payvo/database";
import request from "supertest";
import { app } from "../../../src/app.js";
import { AuthenticatedUserFactory } from "../../factory/authenticated-user.factory.js";
import { MerchantFactory } from "../../factory/merchant.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("PATCH /api/merchants/:merchantId/activate", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("activates an owned closed merchant", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId, {
      status: "CLOSED",
    });

    const response = await request(app)
      .patch(`/api/merchants/${merchant.id}/activate`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .send({})
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Merchant activated successfully",
      data: {
        id: merchant.id,
        mid: merchant.mid,
        userId: authUser.userId,
        status: "ACTIVE",
        closedAt: null,
      },
    });
    await expect(
      prisma.merchant.findUniqueOrThrow({ where: { id: merchant.id } }),
    ).resolves.toMatchObject({ status: "ACTIVE", closedAt: null });
  });

  it("returns conflict when the merchant is already active", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);

    const response = await request(app)
      .patch(`/api/merchants/${merchant.id}/activate`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .send({})
      .expect(409);

    expect(response.body.error.code).toBe("MERCHANT_STATUS_CONFLICT");
  });

  it("does not activate a merchant owned by another user", async () => {
    const owner = await AuthenticatedUserFactory.create();
    const otherUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(owner.userId, {
      status: "CLOSED",
    });

    const response = await request(app)
      .patch(`/api/merchants/${merchant.id}/activate`)
      .set("Authorization", `Bearer ${otherUser.accessToken}`)
      .send({})
      .expect(404);

    expect(response.body.error.code).toBe("MERCHANT_NOT_FOUND");
    await expect(
      prisma.merchant.findUniqueOrThrow({ where: { id: merchant.id } }),
    ).resolves.toMatchObject({ status: "CLOSED" });
  });

  it("requires authentication", async () => {
    const response = await request(app)
      .patch(`/api/merchants/${randomUUID()}/activate`)
      .send({})
      .expect(401);
    expect(response.body.error.code).toBe("MISSING_ACCESS_TOKEN");
  });
});
