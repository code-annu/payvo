import "reflect-metadata";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import type { Express } from "express";
import { handleError } from "./core/middleware/error-handler.middleware.js";
import { AuthRouter } from "./modules/auth/auth.module.js";
import { AccountRouter } from "./modules/account/account.module.js";
import container from "./core/di/container.js";

export const app: Express = express();

app.disable("x-powered-by");
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const authRouter = container.get(AuthRouter);
app.use("/api/auth", authRouter.router);

const accountRouter = container.get(AccountRouter);
app.use("/api/account", accountRouter.router);

app.use(handleError);

export default app;
