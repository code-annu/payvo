import request from "supertest";
import { app } from "../../../src/app.js";
import { AuthenticatedUserFactory } from "../../factory/authenticated-user.factory.js";
import { MerchantFactory } from "../../factory/merchant.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("GET /api/merchants", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("returns only the authenticated user's merchants", async () => {
    const owner = await AuthenticatedUserFactory.create();
    const otherUser = await AuthenticatedUserFactory.create();
    const merchant = await MerchantFactory.create(owner.userId);
    await MerchantFactory.create(otherUser.userId);

    const response = await request(app)
      .get("/api/merchants")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Merchants retrieved successfully",
      data: [
        {
          id: merchant.id,
          mid: merchant.mid,
          userId: owner.userId,
          closedAt: null,
          status: "ACTIVE",
        },
      ],
    });
  });

  it("requires authentication", async () => {
    const response = await request(app).get("/api/merchants").expect(401);
    expect(response.body.error.code).toBe("MISSING_ACCESS_TOKEN");
  });
});
