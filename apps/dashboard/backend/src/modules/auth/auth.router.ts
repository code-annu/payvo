import { Router, type Router as ExpressRouter } from "express";
import { inject, injectable } from "inversify";
import { AuthenticateMiddleware } from "@/core/middleware/authenticate.middleware.js";
import { validateRequest } from "@/core/middleware/validate-request.middleware.js";
import { AuthController } from "./auth.controller.js";
import { LoginSchema, RotateTokenSchema, SignupSchema } from "./auth.schema.js";

@injectable()
export class AuthRouter {
  readonly router: ExpressRouter;

  constructor(
    @inject(AuthController) controller: AuthController,
    @inject(AuthenticateMiddleware)
    authenticateMiddleware: AuthenticateMiddleware,
  ) {
    this.router = Router();
    this.router.post(
      "/signup",
      validateRequest(SignupSchema),
      controller.signup,
    );
    this.router.post("/login", validateRequest(LoginSchema), controller.login);
    this.router.post(
      "/rotate-token",
      validateRequest(RotateTokenSchema),
      controller.rotateToken,
    );
    this.router.post(
      "/logout",
      authenticateMiddleware.handle,
      controller.logout,
    );
    this.router.get("/me", authenticateMiddleware.handle, controller.authMe);
  }
}
