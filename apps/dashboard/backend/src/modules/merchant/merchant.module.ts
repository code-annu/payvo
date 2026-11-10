import { ContainerModule } from "inversify";
import { MerchantController } from "./merchant.controller.js";
import { MerchantRouter } from "./merchant.router.js";
import { MerchantService } from "./merchant.service.js";
import { MerchantRepository } from "./repository/merchant.repository.js";

export const merchantModule = new ContainerModule(({ bind }) => {
  bind(MerchantRepository).toSelf();
  bind(MerchantService).toSelf();
  bind(MerchantController).toSelf();
  bind(MerchantRouter).toSelf();
});

export { MerchantRouter };
