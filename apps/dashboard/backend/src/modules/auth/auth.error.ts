import { AppError } from "@payvo/shared/error";
import { StatusCode } from "@payvo/shared/http";

export enum AuthErrorCode {
  EMAIL_ALREADY_EXISTS = "EMAIL_ALREADY_EXISTS",
  INVALID_CREDENTIALS = "INVALID_CREDENTIALS",
  INVALID_REFRESH_TOKEN = "INVALID_REFRESH_TOKEN",
  REVOKED_REFRESH_TOKEN = "REVOKED_REFRESH_TOKEN",
  EXPIRED_SESSION = "EXPIRED_SESSION",
  REVOKED_SESSION = "REVOKED_SESSION",
  INVALID_ACCESS_TOKEN = "INVALID_ACCESS_TOKEN",
  MISSING_ACCESS_TOKEN = "MISSING_ACCESS_TOKEN",
}

export class InvalidCredentialsError extends AppError {
  constructor(message?: string) {
    super({
      code: AuthErrorCode.INVALID_CREDENTIALS,
      message: message || "Invalid credentials provided",
      statusCode: StatusCode.Error.UNAUTHORIZED,
    });
  }
}

export class EmailAlreadyExistsError extends AppError {
  constructor(message?: string) {
    super({
      code: AuthErrorCode.EMAIL_ALREADY_EXISTS,
      message: message || "An account with this email already exists",
      statusCode: StatusCode.Error.CONFLICT,
    });
  }
}

export class InvalidRefreshTokenError extends AppError {
  constructor() {
    super({
      code: AuthErrorCode.INVALID_REFRESH_TOKEN,
      message: "Invalid refresh token",
      statusCode: StatusCode.Error.UNAUTHORIZED,
    });
  }
}

export class RevokedRefreshTokenError extends AppError {
  constructor() {
    super({
      code: AuthErrorCode.REVOKED_REFRESH_TOKEN,
      message: "Refresh token has been revoked",
      statusCode: StatusCode.Error.UNAUTHORIZED,
    });
  }
}

export class ExpiredSessionError extends AppError {
  constructor() {
    super({
      code: AuthErrorCode.EXPIRED_SESSION,
      message: "Session has expired",
      statusCode: StatusCode.Error.UNAUTHORIZED,
    });
  }
}

export class RevokedSessionError extends AppError {
  constructor() {
    super({
      code: AuthErrorCode.REVOKED_SESSION,
      message: "Session has been revoked",
      statusCode: StatusCode.Error.UNAUTHORIZED,
    });
  }
}

export class InvalidAccessTokenError extends AppError {
  constructor(message = "Invalid or expired access token") {
    super({
      code: AuthErrorCode.INVALID_ACCESS_TOKEN,
      message,
      statusCode: StatusCode.Error.UNAUTHORIZED,
    });
  }
}

export class MissingAccessTokenError extends AppError {
  constructor(message = "Authorization token is required") {
    super({
      code: AuthErrorCode.MISSING_ACCESS_TOKEN,
      message,
      statusCode: StatusCode.Error.UNAUTHORIZED,
    });
  }
}
