import { StatusCode, buildSuccessResponse } from "@payvo/shared/http";
import type { Request, Response } from "express";
import { inject, injectable } from "inversify";
import { catchAsync } from "@/core/handler/async.catch.js";
import type { AuthRequest } from "@/core/middleware/authenticate.middleware.js";
import {
  clearRefreshCookie,
  setRefreshCookie,
} from "@/core/cookie/refresh-token.cookie.js";
import { getClientInfo } from "@/core/util/client.util.js";
import type { LoginInput, SignupInput } from "./auth.dto.js";
import { AuthService } from "./auth.service.js";

@injectable()
export class AuthController {
  constructor(@inject(AuthService) private readonly authService: AuthService) {}

  readonly signup = catchAsync(async (req: Request, res: Response) => {
    const input: SignupInput = {
      ...req.body,
      client: getClientInfo(req),
    };
    const result = await this.authService.signup(input);

    setRefreshCookie(res, result.refreshToken);
    return res.status(StatusCode.Success.CREATED).json(
      buildSuccessResponse({
        message: "Account created successfully",
        data: {
          accessToken: result.accessToken.token,
          expiresAt: result.accessToken.expiresAt,
        },
      }),
    );
  });

  readonly login = catchAsync(async (req: Request, res: Response) => {
    const input: LoginInput = {
      ...req.body,
      client: getClientInfo(req),
    };
    const result = await this.authService.login(input);

    setRefreshCookie(res, result.refreshToken);
    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "Logged in successfully",
        data: {
          accessToken: result.accessToken.token,
          expiresAt: result.accessToken.expiresAt,
        },
      }),
    );
  });

  readonly rotateToken = catchAsync(async (req: Request, res: Response) => {
    const result = await this.authService.rotateToken(req.cookies.refreshToken);

    setRefreshCookie(res, result.refreshToken);
    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "Tokens rotated successfully",
        data: {
          accessToken: result.accessToken.token,
          expiresAt: result.accessToken.expiresAt,
        },
      }),
    );
  });

  readonly logout = catchAsync(async (req: Request, res: Response) => {
    const authReq = req as AuthRequest;
    await this.authService.logout(authReq.auth!.sid);
    clearRefreshCookie(res);

    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({ message: "Logged out successfully", data: {} }),
    );
  });

  readonly authMe = catchAsync(async (req: Request, res: Response) => {
    const authReq = req as AuthRequest;
    const user = await this.authService.authMe(authReq.auth!.sub);

    return res.status(StatusCode.Success.OK).json(
      buildSuccessResponse({
        message: "Authenticated user retrieved successfully",
        data: user,
      }),
    );
  });
}
