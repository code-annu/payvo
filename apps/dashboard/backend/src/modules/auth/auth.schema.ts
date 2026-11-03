import { EmailSchema, PasswordSchema } from "@payvo/shared/schema";
import z from "zod";

export const SignupSchema = {
  body: z.strictObject({
    email: EmailSchema.nonempty("Email cannot be empty"),
    password: PasswordSchema.nonempty("Password cannot be empty"),
  }),
};

export const LoginSchema = {
  body: z.strictObject({
    email: EmailSchema.nonempty("Email cannot be empty"),
    password: z
      .string("Password is required")
      .trim()
      .nonempty("Password cannot be empty"),
  }),
};

export const RotateTokenSchema = {
  cookies: z.object({
    refreshToken: z
      .string("Refresh token is required")
      .trim()
      .nonempty("Refresh token cannot be empty"),
  }),
};
