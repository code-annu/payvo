import { StatusCode, buildSuccessResponse } from "@payvo/shared/http";
import type { Response } from "express";
import { inject, injectable } from "inversify";
import { catchAsync } from "@/core/handler/async.catch.js";
import type { AuthRequest } from "@/core/middleware/authenticate.middleware.js";
import { MerchantService } from "./merchant.service.js";

@injectable()
export class MerchantController {
  constructor(
    @inject(MerchantService)
    private readonly merchantService: MerchantService,
  ) {}

  readonly create = catchAsync(async (req: AuthRequest, res: Response) => {
    const merchant = await this.merchantService.createMerchant({
      userId: req.auth!.sub,
    });
    return res.status(StatusCode.Success.CREATED).json(
      buildSuccessResponse({
        message: "Merchant created successfully",
        data: merchant,
      }),
    );
  });

  readonly list = catchAsync(async (req: AuthRequest, res: Response) => {
    const merchants = await this.merchantService.getUserMerchants(
      req.auth!.sub,
    );
    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "Merchants retrieved successfully",
        data: merchants,
      }),
    );
  });

  readonly get = catchAsync(async (req: AuthRequest, res: Response) => {
    const merchant = await this.merchantService.getMerchant({
      userId: req.auth!.sub,
      merchantId: req.params.merchantId as string,
    });
    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "Merchant retrieved successfully",
        data: merchant,
      }),
    );
  });

  readonly close = catchAsync(async (req: AuthRequest, res: Response) => {
    const merchant = await this.merchantService.closeMerchant({
      userId: req.auth!.sub,
      merchantId: req.params.merchantId as string,
    });
    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "Merchant closed successfully",
        data: merchant,
      }),
    );
  });

  readonly activate = catchAsync(async (req: AuthRequest, res: Response) => {
    const merchant = await this.merchantService.activateMerchant({
      userId: req.auth!.sub,
      merchantId: req.params.merchantId as string,
    });
    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "Merchant activated successfully",
        data: merchant,
      }),
    );
  });
}
