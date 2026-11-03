import { AppError } from "@payvo/shared/error";
import { StatusCode } from "@payvo/shared/http";

export enum AccountErrorCode {
  PROFILE_ALREADY_EXISTS = "PROFILE_ALREADY_EXISTS",
  PROFILE_NOT_FOUND = "PROFILE_NOT_FOUND",
}

export class ProfileNotFoundError extends AppError {
  constructor(message?: string) {
    super({
      code: AccountErrorCode.PROFILE_NOT_FOUND,
      message: message || "User profile not found",
      statusCode: StatusCode.Error.NOT_FOUND,
    });
  }
}

export class ProfileAlreadyExistsError extends AppError {
  constructor(message?: string) {
    super({
      code: AccountErrorCode.PROFILE_ALREADY_EXISTS,
      message: message || "A profile for this account already exists",
      statusCode: StatusCode.Error.CONFLICT,
    });
  }
}
