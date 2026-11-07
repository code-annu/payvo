import { ContainerModule } from "inversify";
import { ActivateMerchantController } from "./controllers/activate-merchant.controller.js";
import { CloseMerchantController } from "./controllers/close-merchant.controller.js";
import { CreateMerchantController } from "./controllers/create-merchant.controller.js";
import { GetMerchantController } from "./controllers/get-merchant.controller.js";
import { GetUserMerchantsController } from "./controllers/get-user-merchants.controller.js";
import { MerchantRouter } from "./merchant.router.js";
import { MerchantService } from "./merchant.service.js";
import { MerchantRepository } from "./repository/merchant.repository.js";

export const merchantModule = new ContainerModule(({ bind }) => {
  bind(MerchantRepository).toSelf();
  bind(MerchantService).toSelf();
  bind(CreateMerchantController).toSelf();
  bind(GetUserMerchantsController).toSelf();
  bind(GetMerchantController).toSelf();
  bind(CloseMerchantController).toSelf();
  bind(ActivateMerchantController).toSelf();
  bind(MerchantRouter).toSelf();
});

export { MerchantRouter };
