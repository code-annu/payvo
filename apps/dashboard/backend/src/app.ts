import "reflect-metadata";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import type { Express } from "express";
import { handleError } from "./core/middleware/error-handler.middleware.js";
import { AuthRouter } from "./modules/auth/auth.module.js";
import { AccountRouter } from "./modules/account/account.module.js";
import { MerchantRouter } from "./modules/merchant/merchant.module.js";
import { ApiKeyRouter } from "./modules/api-key/api-key.module.js";
import container from "./core/di/container.js";
import { serverConfig } from "@payvo/config/server";

export const app: Express = express();

const corsOptions = {
  origin: serverConfig.frontendUrl,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true, // if you're sending cookies or auth headers
};

app.disable("x-powered-by");
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/api/health", (_, res) => {
  res.status(200).json({ status: "ok" });
});

const authRouter = container.get(AuthRouter);
app.use("/api/auth", authRouter.router);

const accountRouter = container.get(AccountRouter);
app.use("/api/account", accountRouter.router);

const merchantRouter = container.get(MerchantRouter);
app.use("/api/merchants", merchantRouter.router);

const apiKeyRouter = container.get(ApiKeyRouter);
app.use("/api/merchants", apiKeyRouter.router);

app.use(handleError);

export default app;
