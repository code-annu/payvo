import { ContainerModule } from "inversify";
import { MerchantContract } from "../merchant/contract/merchant.contract.js";
import { ApiKeyController } from "./api-key.controller.js";
import { ApiKeyRepository } from "./repository/api-key.repository.js";
import { ApiKeyRouter } from "./api-key.router.js";
import { ApiKeyService } from "./api-key.service.js";

export const apiKeyModule = new ContainerModule(({ bind }) => {
  bind(ApiKeyRepository).toSelf();
  bind(MerchantContract).toSelf();
  bind(ApiKeyService).toSelf();
  bind(ApiKeyController).toSelf();
  bind(ApiKeyRouter).toSelf();
});

export { ApiKeyRouter };
