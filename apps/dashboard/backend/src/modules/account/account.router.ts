import { Router, type Router as ExpressRouter } from "express";
import { inject, injectable } from "inversify";
import { AuthenticateMiddleware } from "@/core/middleware/authenticate.middleware.js";
import { validateRequest } from "@/core/middleware/validate-request.middleware.js";
import { AccountController } from "./account.controller.js";
import {
  CreateUserProfileSchema,
  UpdateUserProfileSchema,
} from "./account.schema.js";

@injectable()
export class AccountRouter {
  readonly router: ExpressRouter;

  constructor(
    @inject(AccountController) controller: AccountController,
    @inject(AuthenticateMiddleware)
    authenticateMiddleware: AuthenticateMiddleware,
  ) {
    this.router = Router();
    this.router.post(
      "/profile",
      authenticateMiddleware.handle,
      validateRequest(CreateUserProfileSchema),
      controller.createUserProfile,
    );
    this.router.get(
      "/profile",
      authenticateMiddleware.handle,
      controller.getUserProfile,
    );
    this.router.patch(
      "/profile",
      authenticateMiddleware.handle,
      validateRequest(UpdateUserProfileSchema),
      controller.updateUserProfile,
    );
    this.router.delete(
      "/",
      authenticateMiddleware.handle,
      controller.deleteAccount,
    );
  }
}
