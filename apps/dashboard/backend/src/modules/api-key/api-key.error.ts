import { AppError } from "@payvo/shared/error";
import { StatusCode } from "@payvo/shared/http";

export enum ApiKeyErrorCode {
  ACTIVE_KEY_ALREADY_EXISTS = "ACTIVE_API_KEY_ALREADY_EXISTS",
  NO_ACTIVE_KEY = "NO_ACTIVE_API_KEY",
  NOT_FOUND = "API_KEY_NOT_FOUND",
}

export class ActiveApiKeyAlreadyExistsError extends AppError {
  constructor() {
    super({
      code: ApiKeyErrorCode.ACTIVE_KEY_ALREADY_EXISTS,
      message: "An active API key already exists for this merchant",
      statusCode: StatusCode.Error.CONFLICT,
    });
  }
}

export class NoActiveApiKeyError extends AppError {
  constructor() {
    super({
      code: ApiKeyErrorCode.NO_ACTIVE_KEY,
      message: "No active API key exists for this merchant",
      statusCode: StatusCode.Error.NOT_FOUND,
    });
  }
}

export class ApiKeyNotFoundError extends AppError {
  constructor() {
    super({
      code: ApiKeyErrorCode.NOT_FOUND,
      message: "API key not found for this merchant",
      statusCode: StatusCode.Error.NOT_FOUND,
    });
  }
}
