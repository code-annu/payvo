import { z } from "zod";
import {validateEnv} from "../env.validation.js";

const accessTokenEnvSchema = z.object({
  ACCESS_TOKEN_SECRET: z.string('Access token is required').trim().min(1),
  ACCESS_TOKEN_EXPIRY_MINUTES: z.coerce.number("Access token expiry minutes required").int().positive(),
});

const accessTokenEnv = validateEnv(accessTokenEnvSchema, "Access Token");

const sessionEnvSchema = z.object({
  SESSION_EXPIRY_DAYS: z.coerce.number().int().positive().default(30),
});

const sessionEnv = validateEnv(sessionEnvSchema, "SESSION");

export const authConfig = {
  accessToken: {
    secret: accessTokenEnv.ACCESS_TOKEN_SECRET,
    expiryMinutes: accessTokenEnv.ACCESS_TOKEN_EXPIRY_MINUTES,
  },
  session: { expiryDays: sessionEnv.SESSION_EXPIRY_DAYS },
};

