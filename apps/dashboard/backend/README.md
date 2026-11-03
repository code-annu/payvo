# Dashboard Backend Authentication

This README describes the authentication feature currently implemented by the Dashboard backend. Update the relevant sections alongside future auth changes so route behavior, configuration, and security notes stay aligned with the code.

## Contents

- [Overview](#overview)
- [Responsibilities and architecture](#responsibilities-and-architecture)
- [Module structure](#module-structure)
- [Authentication workflows](#authentication-workflows)
- [API reference](#api-reference)
- [Configuration](#configuration)
- [Security and limitations](#security-and-limitations)
- [Errors](#errors)
- [Dependencies](#dependencies)
- [Testing](#testing)
- [Extending this module](#extending-this-module)

## Overview

The feature under `src/modules/auth` creates accounts, authenticates credentials, issues access and refresh tokens, rotates refresh tokens, revokes sessions at logout, and returns the current user's email and email-verification timestamp. The application mounts its router at `/api/auth`.

Email verification and password reset are not implemented as auth workflows. The user model has an `emailVerifiedAt` field, which `/me` reports, but this module does not send verification messages or change that field.

## Responsibilities and architecture

The feature owns auth routes, request schemas, orchestration, auth-specific errors, and user/session persistence operations. Password and token primitives live in `@payvo/shared/auth`; token lifetime and signing secret come from `@payvo/config/auth`; Prisma models and transactions come from `@payvo/database`.

```mermaid
flowchart TD
  Request[HTTP request] --> Router[AuthRouter]
  Router --> Validate[validateRequest and Zod schemas]
  Validate --> Controller[AuthController]
  Controller --> Service[AuthService]
  Service --> Repos[UserRepository and SessionRepository]
  Repos --> DB[(PostgreSQL through Prisma)]
  Service --> Shared[@payvo/shared/auth]
  Service --> Config[@payvo/config/auth]
  Controller --> Cookie[Refresh cookie helper]
  Middleware[AuthenticateMiddleware] --> Shared
  Middleware --> UserContract[UserContract]
  UserContract --> UserRepo[UserRepository]
```

`AuthRouter` receives its controller and authentication middleware through Inversify. `authModule` binds the auth classes and is loaded by the application container. The service coordinates business rules and wraps signup, login, logout, and refresh rotation persistence work in `dbTransaction`. Repositories accept the transaction client for these operations. `UserContract` is a small adapter used by the auth middleware to look up a non-deleted user through `UserRepository`.

## Module structure

```text
src/modules/auth/
├── auth.controller.ts       # HTTP handlers, response shaping, refresh cookie writes
├── auth.dto.ts              # Service input/output types
├── auth.error.ts            # Auth error codes and AppError subclasses
├── auth.module.ts           # Inversify bindings and router export
├── auth.router.ts           # Route definitions and middleware order
├── auth.schema.ts           # Zod body/cookie validation schemas
├── auth.service.ts          # Signup, login, logout, /me, refresh rotation
├── auth.test.ts             # AuthService unit tests (currently logout, /me, rotation)
├── contract/
│   └── user.contract.ts     # User lookup interface used by middleware
└── repository/
    ├── session.repository.ts # Session and refresh-token persistence
    └── user.repository.ts    # User lookup and creation
```

Related infrastructure is in `src/core/middleware` (request validation, access-token authentication, global errors), `src/core/cookie/refresh-token.cookie.ts`, `src/core/di/container.ts`, and `packages/config` / `packages/shared`.

## Authentication workflows

### Signup and login

The router validates JSON bodies, then the controller adds client metadata from `getClientInfo(req)`. Signup hashes the password with Argon2id, generates an opaque refresh token, stores only its SHA-256 digest with a new session, and creates an access JWT. Login looks up an active account by case-insensitive email, verifies its password, then creates a new session and token pair. Both persist account/session changes transactionally. The refresh token is placed in a cookie; the JSON response includes only the access token and expiry.

### Refresh rotation

`POST /rotate-token` validates the `refreshToken` cookie. The service hashes the supplied token and checks that its record exists, is not revoked, belongs to an active session, and has not expired. It atomically revokes the presented token and creates a new hashed token in that session. The response replaces the cookie and returns a new access token. A concurrent attempt to revoke an already-used token is rejected.

### Logout and current user

Logout requires a valid bearer access token. It revokes the corresponding session and active refresh-token records in a transaction, clears the refresh cookie, and responds with an empty data object. `/me` also requires a bearer token and returns the account email and `emailVerifiedAt` value.

## API reference

All routes are under `/api/auth`. JSON bodies use `Content-Type: application/json`. Examples show response `data`; the application wraps successes with `buildSuccessResponse` and errors with `buildErrorResponse`.

| Method and path | Auth | Request | Success |
|---|---|---|---|
| `POST /signup` | No | JSON `email`, `password` | `201`; sets refresh cookie; `{ message, data: { accessToken, expiresAt } }` |
| `POST /login` | No | JSON `email`, `password` | `200`; sets refresh cookie; same data shape |
| `POST /rotate-token` | No bearer token; refresh cookie required | Cookie `refreshToken` | `200`; replaces refresh cookie; same data shape |
| `POST /logout` | `Authorization: Bearer <access-token>` | No body | `200`; clears refresh cookie; `{ message, data: {} }` |
| `GET /me` | `Authorization: Bearer <access-token>` | No body | `200`; `{ message, data: { email, emailVerifiedAt } }` |

Signup and login bodies are strict objects, so unknown keys are rejected. Email uses shared `EmailSchema` plus a non-empty check. Signup password uses shared `PasswordSchema` plus a non-empty check; login password is trimmed and non-empty. The exact password policy is defined in `packages/shared/src/schema/user.schema.ts`.

```http
POST /api/auth/signup
Content-Type: application/json

{"email":"person@example.com","password":"example-password"}
```

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "accessToken": "<signed-jwt>",
    "expiresAt": "<ISO date serialized by JSON>"
  }
}
```

```http
POST /api/auth/rotate-token
Cookie: refreshToken=<opaque-token>
```

Validation failures return `400 BAD_REQUEST` with field details. Missing/invalid access credentials and invalid refresh/session states return `401`; duplicate email returns `409`. Exact error envelope is built by `@payvo/shared/http` (`buildErrorResponse`). Unexpected errors return `500` with `INTERNAL_SERVER`. The refresh cookie is named `refreshToken`, scoped to `/api/auth`, with max age based on session expiry. In production it is `HttpOnly`, `Secure`, and `SameSite=Strict`; outside production, `HttpOnly` and `Secure` are false and `SameSite=Lax`.

## Configuration

Auth reads environment variables through `@payvo/config/auth` and validates them with Zod at module initialization.

| Variable | Purpose | Required |
|---|---|---|
| `ACCESS_TOKEN_SECRET` | Secret used to sign and verify HS256 access JWTs | Yes; non-empty |
| `ACCESS_TOKEN_EXPIRY_MINUTES` | Access-token lifetime in minutes | Yes; positive integer |
| `SESSION_EXPIRY_DAYS` | Session lifetime and refresh-cookie max age | No; defaults to `30`, must be a positive integer if set |

```dotenv
ACCESS_TOKEN_SECRET=<replace-with-a-long-random-secret>
ACCESS_TOKEN_EXPIRY_MINUTES=15
SESSION_EXPIRY_DAYS=30
```

The database package separately requires `DATABASE_URL` for PostgreSQL. It is an application runtime requirement, not an auth-specific setting.

## Security and limitations

- Passwords are hashed and verified with Argon2id (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`).
- Access tokens are HS256 JWTs with `sub` (user id), `sid` (session id), issued-at, and configured expiration. Verification restricts algorithms to HS256.
- Refresh tokens contain 64 random bytes encoded as base64url. Only SHA-256 hashes are persisted; rotation revokes the prior token.
- Email lookup is case-insensitive and ignores soft-deleted accounts. The database schema notes active-email uniqueness is enforced by a partial lower(email) SQL index; the repository's pre-check alone is not the uniqueness guarantee.
- Authenticated requests validate the JWT and ensure the referenced user still exists and is not soft-deleted.
- Access middleware does not check whether the `sid` session is currently revoked or expired. Therefore, a previously issued access token can remain accepted until its JWT expiry after logout, provided the user still exists. Logout revokes refresh capability immediately.
- Signup checks for an existing email inside a transaction, but the exact behavior under simultaneous signup races depends on the database unique index and global handling of Prisma constraint errors; no auth-specific translation for that race is shown here.
- Login returns the same `InvalidCredentialsError` for an unknown email and wrong password. Other refresh failures have distinct error codes/messages.
- No rate limiting, MFA, email verification flow, password-reset flow, or session listing/revocation management endpoints are implemented in this module.
- The cookie is not `HttpOnly` or `Secure` outside production. Production deployments should use the production environment setting and appropriately configured HTTPS and CORS origins.

## Errors

Auth errors extend `AppError` and are serialized by `handleError`:

| Code | HTTP | Meaning |
|---|---:|---|
| `EMAIL_ALREADY_EXISTS` | 409 | Signup email already belongs to an active account |
| `INVALID_CREDENTIALS` | 401 | Invalid login, missing user, or user no longer active |
| `INVALID_REFRESH_TOKEN` | 401 | Unknown refresh token |
| `REVOKED_REFRESH_TOKEN` | 401 | Refresh token revoked or already consumed |
| `EXPIRED_SESSION` | 401 | Session expiry has passed |
| `REVOKED_SESSION` | 401 | Session has been revoked |
| `INVALID_ACCESS_TOKEN` | 401 | Bearer token is malformed, invalid, or expired |
| `MISSING_ACCESS_TOKEN` | 401 | Authorization bearer token missing |
| `BAD_REQUEST` | 400 | Zod request validation failed; response includes issue details |

Known `AppError`s retain their status, code, message, and details in the shared error envelope. Unrecognized errors receive a generic `500 INTERNAL_SERVER` response. `catchAsync` forwards async controller errors to this handler.

## Dependencies

| Package or component | Use |
|---|---|
| `inversify` | Feature bindings and constructor injection |
| `zod` and `@payvo/shared/schema` | Request validation and shared email/password rules |
| `@payvo/database` | Prisma access and transaction client |
| `@payvo/config/auth` | Token secret and token/session lifetimes |
| `@payvo/shared/auth` | Argon2id password hashing, refresh-token generation/hash, JWT signing/verification |
| Express, `cookie-parser` | HTTP routing and parsed refresh cookie |
| `date-fns` | Access-token and session expiry date calculation |
| `ua-parser-js` | Client metadata extraction through core client utilities |

## Testing

The backend package provides these scripts (run from the repository root):

```bash
pnpm --filter @payvo/dashboard-backend test:unit
pnpm --filter @payvo/dashboard-backend test:integration
```

`test:unit` runs Vitest. `test:integration` applies the database test migrations and runs Vitest with `apps/dashboard/backend/.env.test` via `dotenv`; it therefore requires the test environment file and a reachable test database. The auth test file currently covers token rotation success and rejection paths, logout service delegation, and `/me` service behavior. It does not exercise HTTP routes, signup/login, cookie flags, or the authentication middleware. These commands are documented from package scripts; they were not run as part of this documentation change.

## Extending this module

When adding an auth capability, update the route and schema, controller/service flow, repository or shared integration as needed, error definitions, tests, and this README together. Keep API examples and configuration entries tied to actual implementation, and move completed items out of limitations only after the behavior and coverage exist.
