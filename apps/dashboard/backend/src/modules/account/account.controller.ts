import { StatusCode, buildSuccessResponse } from "@payvo/shared/http";
import type { Response } from "express";
import { inject, injectable } from "inversify";
import { catchAsync } from "@/core/handler/async.catch.js";
import type { AuthRequest } from "@/core/middleware/authenticate.middleware.js";
import type { CreateUserProfileInput } from "./account.dto.js";
import { AccountService } from "./account.service.js";

@injectable()
export class AccountController {
  constructor(
    @inject(AccountService) private readonly accountService: AccountService,
  ) {}

  readonly createUserProfile = catchAsync(
    async (req: AuthRequest, res: Response) => {
      const input: CreateUserProfileInput = {
        ...req.body,
        userId: req.auth!.sub,
      };
      const profile = await this.accountService.createUserProfile(input);

      return res.status(StatusCode.Success.CREATED).json(
        buildSuccessResponse({
          message: "User profile created successfully",
          data: profile,
        }),
      );
    },
  );

  readonly getUserProfile = catchAsync(
    async (req: AuthRequest, res: Response) => {
      const profile = await this.accountService.getUserProfile(req.auth!.sub);

      return res.status(StatusCode.Success.OK).json(
        buildSuccessResponse({
          message: "User profile retrieved successfully",
          data: profile,
        }),
      );
    },
  );

  readonly updateUserProfile = catchAsync(
    async (req: AuthRequest, res: Response) => {
      const profile = await this.accountService.updateUserProfile(
        req.auth!.sub,
        req.body,
      );

      return res.status(StatusCode.Success.OK).json(
        buildSuccessResponse({
          message: "User profile updated successfully",
          data: profile,
        }),
      );
    },
  );
}
