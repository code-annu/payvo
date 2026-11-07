import { StatusCode, buildSuccessResponse } from "@payvo/shared/http";
import type { Response } from "express";
import { inject, injectable } from "inversify";
import { catchAsync } from "@/core/handler/async.catch.js";
import type { AuthRequest } from "@/core/middleware/authenticate.middleware.js";
import { MerchantService } from "../merchant.service.js";

@injectable()
export class GetMerchantController {
  constructor(
    @inject(MerchantService)
    private readonly merchantService: MerchantService,
  ) {}

  readonly handle = catchAsync(async (req: AuthRequest, res: Response) => {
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
}
