import { StatusCode, buildSuccessResponse } from "@payvo/shared/http";
import type { Response } from "express";
import { inject, injectable } from "inversify";
import { catchAsync } from "@/core/handler/async.catch.js";
import type { AuthRequest } from "@/core/middleware/authenticate.middleware.js";
import { ApiKeyService } from "./api-key.service.js";

@injectable()
export class ApiKeyController {
  constructor(
    @inject(ApiKeyService)
    private readonly apiKeyService: ApiKeyService,
  ) {}

  readonly generate = catchAsync(async (req: AuthRequest, res: Response) => {
    const apiKey = await this.apiKeyService.generateApiKey({
      userId: req.auth!.sub,
      merchantId: req.params.merchantId as string,
    });
    return res.status(StatusCode.Success.CREATED).json(
      buildSuccessResponse({
        message: "API key generated successfully",
        data: apiKey,
      }),
    );
  });

  readonly getActive = catchAsync(async (req: AuthRequest, res: Response) => {
    const apiKey = await this.apiKeyService.getActiveApiKey({
      userId: req.auth!.sub,
      merchantId: req.params.merchantId as string,
    });
    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "Active API key retrieved successfully",
        data: apiKey,
      }),
    );
  });

  readonly list = catchAsync(async (req: AuthRequest, res: Response) => {
    const apiKeys = await this.apiKeyService.listApiKeys({
      userId: req.auth!.sub,
      merchantId: req.params.merchantId as string,
    });
    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "API keys retrieved successfully",
        data: apiKeys,
      }),
    );
  });

  readonly rotate = catchAsync(async (req: AuthRequest, res: Response) => {
    const apiKey = await this.apiKeyService.rotateApiKey({
      userId: req.auth!.sub,
      merchantId: req.params.merchantId as string,
      oldKeyRevokeStrategy: req.body.oldKeyRevokeStrategy,
    });
    return res.status(StatusCode.Success.CREATED).json(
      buildSuccessResponse({
        message: "API key rotated successfully",
        data: apiKey,
      }),
    );
  });

  readonly revoke = catchAsync(async (req: AuthRequest, res: Response) => {
    const apiKey = await this.apiKeyService.revokeApiKey({
      userId: req.auth!.sub,
      merchantId: req.params.merchantId as string,
      apiKeyId: req.params.apiKeyId as string,
    });
    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "API key revoked successfully",
        data: apiKey,
      }),
    );
  });
}
