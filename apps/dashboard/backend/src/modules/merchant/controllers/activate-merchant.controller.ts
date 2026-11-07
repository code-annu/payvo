import { StatusCode, buildSuccessResponse } from "@payvo/shared/http";
import type { Response } from "express";
import { inject, injectable } from "inversify";
import { catchAsync } from "@/core/handler/async.catch.js";
import type { AuthRequest } from "@/core/middleware/authenticate.middleware.js";
import { MerchantService } from "../merchant.service.js";

@injectable()
export class ActivateMerchantController {
  constructor(
    @inject(MerchantService)
    private readonly merchantService: MerchantService,
  ) {}

  readonly handle = catchAsync(async (req: AuthRequest, res: Response) => {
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
