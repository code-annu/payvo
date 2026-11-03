import { prisma } from "@payvo/database";
import request from "supertest";
import { app } from "../../../src/app.js";
import { UserFactory } from "../../factory/user.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("authenticates the user, creates a session, and returns auth tokens", async () => {
    const user = await UserFactory.create({
      email: "person@example.com",
      password: "Password123!",
    });

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "PERSON@example.com", password: "Password123!" })
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Logged in successfully",
      data: { accessToken: expect.any(String), expiresAt: expect.any(String) },
    });
    expect(response.headers["set-cookie"]).toEqual(
      expect.arrayContaining([expect.stringContaining("refreshToken=")]),
    );

    const sessions = await prisma.userSession.findMany({
      where: { userId: user.id },
      include: { refreshTokens: true },
    });
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.refreshTokens).toHaveLength(1);
    expect(sessions[0]!.refreshTokens[0]!.tokenHash).not.toBe("");
  });

  it.each([
    { email: "missing@example.com", password: "Password123!" },
    { email: "person@example.com", password: "WrongPassword123!" },
  ])("rejects invalid credentials", async (credentials) => {
    if (credentials.email === "person@example.com") {
      await UserFactory.create({
        email: "person@example.com",
        password: "Password123!",
      });
    }

    const response = await request(app)
      .post("/api/auth/login")
      .send(credentials)
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "INVALID_CREDENTIALS" },
    });
    expect(await prisma.userSession.count()).toBe(0);
  });

  it("authenticates the active user when several deleted users share the email", async () => {
    const deletedUsers = await Promise.all([
      UserFactory.create({
        email: "reused@example.com",
        password: "OldPassword123!",
        deletedAt: new Date(),
      }),
      UserFactory.create({
        email: "reused@example.com",
        password: "OldPassword123!",
        deletedAt: new Date(),
      }),
    ]);

    await prisma.user.updateMany({
      where: { id: { in: deletedUsers.map((user) => user.id) } },
      data: { deletedAt: new Date() },
    });

    const activeUser = await UserFactory.create({
      email: "reused@example.com",
      password: "Password123!",
    });

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "REUSED@example.com", password: "Password123!" })
      .expect(200);

    expect(response.body).toMatchObject({
      success: true,
      message: "Logged in successfully",
    });
    expect(
      await prisma.userSession.count({ where: { userId: activeUser.id } }),
    ).toBe(1);
    expect(
      await prisma.userSession.count({
        where: { userId: { in: deletedUsers.map((user) => user.id) } },
      }),
    ).toBe(0);
  });

  it("rejects login when the matching account is deleted", async () => {
    const user = await UserFactory.create({
      email: "deleted@example.com",
      password: "Password123!",
    });
    await prisma.user.update({
      where: { id: user.id },
      data: { deletedAt: new Date() },
    });

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "deleted@example.com", password: "Password123!" })
      .expect(401);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "INVALID_CREDENTIALS" },
    });
    expect(await prisma.userSession.count()).toBe(0);
  });

  it.each([
    [{ email: "not-an-email", password: "Password123!" }],
    [{ email: "person@example.com", password: "" }],
    [{ email: "person@example.com", password: "Password123!", extra: true }],
    [{}],
  ])("rejects invalid login input %#", async (body) => {
    const response = await request(app)
      .post("/api/auth/login")
      .send(body)
      .expect(400);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "BAD_REQUEST" },
    });
    expect(await prisma.userSession.count()).toBe(0);
  });
});
