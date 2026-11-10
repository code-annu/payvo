import { AppError } from "@payvo/shared/error";
import { StatusCode } from "@payvo/shared/http";

export enum MerchantErrorCode {
  NOT_FOUND = "MERCHANT_NOT_FOUND",
  STATUS_CONFLICT = "MERCHANT_STATUS_CONFLICT",
  INACTIVE = "INACTIVE_MERCHANT",
}

export class MerchantInactiveError extends AppError {
  constructor() {
    super({
      code: MerchantErrorCode.INACTIVE,
      message: "Merchant is not active",
      statusCode: StatusCode.Error.CONFLICT,
      details: { errorCode: MerchantErrorCode.INACTIVE },
    });
  }
}

export class MerchantNotFoundError extends AppError {
  constructor(message = "Merchant not found") {
    super({
      code: MerchantErrorCode.NOT_FOUND,
      message,
      statusCode: StatusCode.Error.NOT_FOUND,
    });
  }
}

export class MerchantStatusConflictError extends AppError {
  constructor(message: string) {
    super({
      code: MerchantErrorCode.STATUS_CONFLICT,
      message,
      statusCode: StatusCode.Error.CONFLICT,
    });
  }
}
