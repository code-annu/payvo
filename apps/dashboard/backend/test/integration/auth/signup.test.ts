import { prisma } from "@payvo/database";
import { verifyPassword } from "@payvo/shared/auth";
import request from "supertest";
import { app } from "../../../src/app.js";
import { UserFactory } from "../../factory/user.factory.js";
import { setupDb } from "../../helper/setupDb.js";

describe("POST /api/auth/signup", () => {
  beforeEach(async () => {
    await setupDb();
  });

  it("creates a user and session, returns an access token, and sets a refresh cookie", async () => {
    const response = await request(app)
      .post("/api/auth/signup")
      .send({ email: "New.User@example.com", password: "Password123!" })
      .expect(201);

    expect(response.body).toMatchObject({
      success: true,
      message: "Account created successfully",
      data: { accessToken: expect.any(String), expiresAt: expect.any(String) },
    });
    expect(response.headers["set-cookie"]).toEqual(
      expect.arrayContaining([expect.stringContaining("refreshToken=")]),
    );

    const user = await prisma.user.findFirst({
      where: { email: "new.user@example.com" },
      include: { sessions: { include: { refreshTokens: true } } },
    });
    expect(user).not.toBeNull();
    expect(await verifyPassword("Password123!", user!.passwordHash)).toBe(true);
    expect(user!.sessions).toHaveLength(1);
    expect(user!.sessions[0]!.refreshTokens).toHaveLength(1);
    expect(user!.sessions[0]!.refreshTokens[0]!.tokenHash).not.toContain(
      "refreshToken=",
    );
  });

  it("rejects an existing email without creating another user or session", async () => {
    await UserFactory.create({ email: "taken@example.com" });

    const response = await request(app)
      .post("/api/auth/signup")
      .send({ email: "TAKEN@example.com", password: "Password123!" })
      .expect(409);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "EMAIL_ALREADY_EXISTS" },
    });
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.userSession.count()).toBe(0);
  });

  it("creates a new account when the email only exists on a deleted account", async () => {
    const deletedUser = await UserFactory.create({
      email: "reusable@example.com",
    });
    await prisma.user.update({
      where: { id: deletedUser.id },
      data: { deletedAt: new Date() },
    });

    await request(app)
      .post("/api/auth/signup")
      .send({ email: "REUSABLE@example.com", password: "Password123!" })
      .expect(201);

    const users = await prisma.user.findMany({
      where: { email: { equals: "reusable@example.com", mode: "insensitive" } },
      orderBy: { createdAt: "asc" },
    });
    expect(users).toHaveLength(2);
    expect(users.find((user) => user.id === deletedUser.id)?.deletedAt).not.toBeNull();
    const activeUser = users.find((user) => user.id !== deletedUser.id);
    expect(activeUser).toBeDefined();
    expect(activeUser?.deletedAt).toBeNull();
    expect(await prisma.userSession.count()).toBe(1);
  });

  it.each([
    [{ email: "not-an-email", password: "Password123!" }],
    [{ email: "valid@example.com", password: "short" }],
    [{ email: "valid@example.com", password: "Password123!", extra: true }],
    [{}],
  ])("rejects invalid signup input %#", async (body) => {
    const response = await request(app)
      .post("/api/auth/signup")
      .send(body)
      .expect(400);

    expect(response.body).toMatchObject({
      success: false,
      error: { code: "BAD_REQUEST" },
    });
    expect(await prisma.user.count()).toBe(0);
  });
});
