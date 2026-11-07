import { Router, type Router as ExpressRouter } from "express";
import { inject, injectable } from "inversify";
import { AuthenticateMiddleware } from "@/core/middleware/authenticate.middleware.js";
import { validateRequest } from "@/core/middleware/validate-request.middleware.js";
import { ActivateMerchantController } from "./controllers/activate-merchant.controller.js";
import { CloseMerchantController } from "./controllers/close-merchant.controller.js";
import { CreateMerchantController } from "./controllers/create-merchant.controller.js";
import { GetMerchantController } from "./controllers/get-merchant.controller.js";
import { GetUserMerchantsController } from "./controllers/get-user-merchants.controller.js";
import { MerchantParamSchema } from "./merchant.schema.js";

@injectable()
export class MerchantRouter {
  readonly router: ExpressRouter;

  constructor(
    @inject(CreateMerchantController)
    createMerchantController: CreateMerchantController,
    @inject(GetUserMerchantsController)
    getUserMerchantsController: GetUserMerchantsController,
    @inject(GetMerchantController)
    getMerchantController: GetMerchantController,
    @inject(CloseMerchantController)
    closeMerchantController: CloseMerchantController,
    @inject(ActivateMerchantController)
    activateMerchantController: ActivateMerchantController,
    @inject(AuthenticateMiddleware)
    authenticateMiddleware: AuthenticateMiddleware,
  ) {
    this.router = Router();
    this.router.post(
      "/",
      authenticateMiddleware.handle,
      createMerchantController.handle,
    );
    this.router.get(
      "/",
      authenticateMiddleware.handle,
      getUserMerchantsController.handle,
    );
    this.router.get(
      "/:merchantId",
      authenticateMiddleware.handle,
      validateRequest(MerchantParamSchema),
      getMerchantController.handle,
    );
    this.router.patch(
      "/:merchantId/close",
      authenticateMiddleware.handle,
      validateRequest(MerchantParamSchema),
      closeMerchantController.handle,
    );
    this.router.patch(
      "/:merchantId/activate",
      authenticateMiddleware.handle,
      validateRequest(MerchantParamSchema),
      activateMerchantController.handle,
    );
  }
}
