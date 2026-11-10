import { Router, type Router as ExpressRouter } from "express";
import { inject, injectable } from "inversify";
import { AuthenticateMiddleware } from "@/core/middleware/authenticate.middleware.js";
import { validateRequest } from "@/core/middleware/validate-request.middleware.js";
import { MerchantController } from "./merchant.controller.js";
import { MerchantParamSchema } from "./merchant.schema.js";

@injectable()
export class MerchantRouter {
  readonly router: ExpressRouter;

  constructor(
    @inject(MerchantController)
    merchantController: MerchantController,
    @inject(AuthenticateMiddleware)
    authenticateMiddleware: AuthenticateMiddleware,
  ) {
    this.router = Router();
    this.router.post(
      "/",
      authenticateMiddleware.handle,
      merchantController.create,
    );
    this.router.get(
      "/",
      authenticateMiddleware.handle,
      merchantController.list,
    );
    this.router.get(
      "/:merchantId",
      authenticateMiddleware.handle,
      validateRequest(MerchantParamSchema),
      merchantController.get,
    );
    this.router.patch(
      "/:merchantId/close",
      authenticateMiddleware.handle,
      validateRequest(MerchantParamSchema),
      merchantController.close,
    );
    this.router.patch(
      "/:merchantId/activate",
      authenticateMiddleware.handle,
      validateRequest(MerchantParamSchema),
      merchantController.activate,
    );
  }
}
