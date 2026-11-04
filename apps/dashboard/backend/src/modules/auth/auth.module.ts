import { ContainerModule } from "inversify";
import { AuthenticateMiddleware } from "@/core/middleware/authenticate.middleware.js";
import { AuthController } from "./auth.controller.js";
import { AuthRouter } from "./auth.router.js";
import { AuthService } from "./auth.service.js";
import { UserContract } from "./contract/user.contract.js";
import { SessionContract } from "./contract/session.contract.js";
import { SessionRepository } from "./repository/session.repository.js";
import { UserRepository } from "./repository/user.repository.js";

/** Bindings owned by the auth feature. Load this module into the app container. */
export const authModule = new ContainerModule(({ bind }) => {
  bind(UserRepository).toSelf();
  bind(UserContract).toSelf();
  bind(SessionContract).toSelf();
  bind(AuthenticateMiddleware).toSelf();
  bind(SessionRepository).toSelf();
  bind(AuthService).toSelf();
  bind(AuthController).toSelf();
  bind(AuthRouter).toSelf();
});

export { AuthRouter };
