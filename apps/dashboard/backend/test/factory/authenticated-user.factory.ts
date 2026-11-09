import { authConfig } from "@payvo/config/auth";
import { signAccessToken } from "@payvo/shared/auth";
import { SessionFactory } from "./session.factory.js";
import { UserFactory } from "./user.factory.js";

export type AuthenticatedUser = {
  userId: string;
  accessToken: string;
};

export class AuthenticatedUserFactory {
  static async create(): Promise<AuthenticatedUser> {
    const user = await UserFactory.create();
    const session = await SessionFactory.create(user.id);
    const accessToken = await signAccessToken(
      { sub: user.id, sid: session.id },
      {
        secret: authConfig.accessToken.secret,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    );

    return { userId: user.id, accessToken };
  }
}
