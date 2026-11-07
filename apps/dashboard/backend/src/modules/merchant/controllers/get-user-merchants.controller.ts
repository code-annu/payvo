import { StatusCode, buildSuccessResponse } from "@payvo/shared/http";
import type { Response } from "express";
import { inject, injectable } from "inversify";
import { catchAsync } from "@/core/handler/async.catch.js";
import type { AuthRequest } from "@/core/middleware/authenticate.middleware.js";
import { MerchantService } from "../merchant.service.js";

@injectable()
export class GetUserMerchantsController {
  constructor(
    @inject(MerchantService)
    private readonly merchantService: MerchantService,
  ) {}

  readonly handle = catchAsync(async (req: AuthRequest, res: Response) => {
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
}
