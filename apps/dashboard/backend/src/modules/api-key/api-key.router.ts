import { Router, type Router as ExpressRouter } from "express";
import { inject, injectable } from "inversify";
import { AuthenticateMiddleware } from "@/core/middleware/authenticate.middleware.js";
import { validateRequest } from "@/core/middleware/validate-request.middleware.js";
import { ApiKeyController } from "./api-key.controller.js";
import {
  ApiKeyMerchantParamSchema,
  RevokeApiKeyParamSchema,
  RotateApiKeyBodySchema,
} from "./api-key.schema.js";

@injectable()
export class ApiKeyRouter {
  readonly router: ExpressRouter;

  constructor(
    @inject(ApiKeyController)
    apiKeyController: ApiKeyController,
    @inject(AuthenticateMiddleware)
    authenticateMiddleware: AuthenticateMiddleware,
  ) {
    this.router = Router();
    const auth = authenticateMiddleware.handle;
    const validateMerchant = validateRequest(ApiKeyMerchantParamSchema);

    this.router.post(
      "/:merchantId/api-keys",
      auth,
      validateMerchant,
      apiKeyController.generate,
    );
    this.router.get(
      "/:merchantId/api-keys",
      auth,
      validateMerchant,
      apiKeyController.list,
    );
    this.router.get(
      "/:merchantId/api-keys/active",
      auth,
      validateMerchant,
      apiKeyController.getActive,
    );
    this.router.post(
      "/:merchantId/api-keys/rotate",
      auth,
      validateMerchant,
      validateRequest(RotateApiKeyBodySchema),
      apiKeyController.rotate,
    );
    this.router.delete(
      "/:merchantId/api-keys/:apiKeyId",
      auth,
      validateRequest(RevokeApiKeyParamSchema),
      apiKeyController.revoke,
    );
  }
}
