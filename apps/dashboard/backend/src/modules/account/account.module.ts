import { ContainerModule } from "inversify";
import { AccountController } from "./account.controller.js";
import { AccountRouter } from "./account.router.js";
import { AccountService } from "./account.service.js";
import { AccountRepository } from "./repository/account.repository.js";
import { DeleteAccountUsecase } from "./usecase/DeleteAccountUsecase.js";

export const accountModule = new ContainerModule(({ bind }) => {
  bind(AccountRepository).toSelf();
  bind(DeleteAccountUsecase).toSelf();
  bind(AccountService).toSelf();
  bind(AccountController).toSelf();
  bind(AccountRouter).toSelf();
});

export { AccountRouter };
