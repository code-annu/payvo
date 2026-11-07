import { z } from "zod";
import { validateEnv } from "../env.validation.js";

const serverEnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().trim().min(1).default("0.0.0.0"),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  FRONTEND_URL: z.url().optional(),
});

const serverEnv = validateEnv(serverEnvSchema, "Server");

export const serverConfig = Object.freeze({
  port: serverEnv.PORT,
  host: serverEnv.HOST,
  nodeEnv: serverEnv.NODE_ENV,
  frontendUrl: serverEnv.FRONTEND_URL,
});
