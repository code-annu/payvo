import { StatusCode, buildSuccessResponse } from "@payvo/shared/http";
import type { Response } from "express";
import { inject, injectable } from "inversify";
import { catchAsync } from "@/core/handler/async.catch.js";
import type { AuthRequest } from "@/core/middleware/authenticate.middleware.js";
import { MerchantService } from "../merchant.service.js";

@injectable()
export class CreateMerchantController {
  constructor(
    @inject(MerchantService)
    private readonly merchantService: MerchantService,
  ) {}

  readonly handle = catchAsync(async (req: AuthRequest, res: Response) => {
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
}
