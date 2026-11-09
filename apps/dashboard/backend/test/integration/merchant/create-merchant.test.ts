import { prisma } from "@payvo/database";
import request from "supertest";
import { app } from "../../../src/app.js";
import { AuthenticatedUserFactory } from "../../factory/authenticated-user.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("POST /api/merchants", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("creates a merchant owned by the authenticated user", async () => {
    const authUser = await AuthenticatedUserFactory.create();

    const response = await request(app)
      .post("/api/merchants")
      .set("Authorization", `Bearer ${authUser.accessToken}`)
      .send({})
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      message: "Merchant created successfully",
      data: {
        id: expect.any(String),
        mid: expect.any(String),
        userId: authUser.userId,
        closedAt: null,
        status: "ACTIVE",
      },
    });
    expect(response.body.data.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    const storedMerchant = await prisma.merchant.findUniqueOrThrow({
      where: { id: response.body.data.id },
    });
    expect(storedMerchant.userId).toBe(authUser.userId);
    expect(await prisma.merchant.count({ where: { userId: authUser.userId } })).toBe(1);
  });

  it("requires authentication", async () => {
    const response = await request(app)
      .post("/api/merchants")
      .send({})
      .expect(401);

    expect(response.body.error.code).toBe("MISSING_ACCESS_TOKEN");
  });
});
