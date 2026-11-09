import { randomUUID } from "node:crypto";
import request from "supertest";
import { app } from "../../../src/app.js";
import { AuthenticatedUserFactory } from "../../factory/authenticated-user.factory.js";
import { MerchantFactory } from "../../factory/merchant.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("GET /api/merchants/:merchantId", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("returns an owned merchant", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(authUser.userId);

    const response = await request(app)
      .get(`/api/merchants/${merchant.id}`)
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Merchant retrieved successfully",
      data: {
        id: merchant.id,
        mid: merchant.mid,
        userId: authUser.userId,
        closedAt: null,
        status: "ACTIVE",
      },
    });
  });

  it("does not return another user's merchant", async () => {
    const owner = await AuthenticatedUserFactory.create();
    const otherUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(owner.userId);

    const response = await request(app)
      .get(`/api/merchants/${merchant.id}`)
      .set("Authorization", `Bearer ${otherUser.accessToken}`)
      .expect(404);

    expect(response.body.error.code).toBe("MERCHANT_NOT_FOUND");
  });

  it("validates the merchant ID", async () => {
    const authUser = await AuthenticatedUserFactory.create();
    const response = await request(app)
      .get("/api/merchants/not-a-uuid")
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .expect(400);

    expect(response.body.error.code).toBe("BAD_REQUEST");
  });

  it("requires authentication", async () => {
    const response = await request(app)
      .get(`/api/merchants/${randomUUID()}`)
      .expect(401);
    expect(response.body.error.code).toBe("MISSING_ACCESS_TOKEN");
  });
});
