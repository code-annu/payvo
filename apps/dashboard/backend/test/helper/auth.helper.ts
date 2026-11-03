import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../../src/app.js";

export type AuthUser = {
  accessToken: { token: string; expiresAt: string };
  refreshToken: string;
};

export async function getAuthUser() {
  const response = await request(app)
    .post("/api/auth/signup")
    .send({
      email: `auth-user-${randomUUID()}@example.com`,
      password: "Password123!",
    })
    .expect(201);

  const cookies = response.headers["set-cookie"] as any as string[];
  const refreshTokenCookie = cookies.find((cookie) =>
    cookie.startsWith("refreshToken="),
  );
  if (!refreshTokenCookie) {
    throw new Error("Signup response did not set a refresh token cookie");
  }

  const refreshToken = decodeURIComponent(
    refreshTokenCookie.split(";")[0]!.slice("refreshToken=".length),
  );

  return {
    accessToken: {
      token: response.body.data.accessToken as string,
      expiresAt: response.body.data.expiresAt as string,
    },
    refreshToken,
  } satisfies AuthUser;
}
