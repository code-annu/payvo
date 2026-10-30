import { z } from "zod";
import {validateEnv} from "../env.validation.js";

const databaseEnvSchema = z.object({
  DATABASE_URL: z.url("Database url is required").trim()
});

const databaseEnv = validateEnv(databaseEnvSchema, "Database");

export const databaseConfig = Object.freeze({
  url: databaseEnv.DATABASE_URL,
});
