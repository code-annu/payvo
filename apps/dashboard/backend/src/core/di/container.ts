import { authModule } from "@/modules/auth/auth.module.js";
import { accountModule } from "@/modules/account/account.module.js";
import { merchantModule } from "@/modules/merchant/merchant.module.js";
import { apiKeyModule } from "@/modules/api-key/api-key.module.js";
import { Container } from "inversify";

export const container = new Container();
container.load(authModule);
container.load(accountModule);
container.load(merchantModule);
container.load(apiKeyModule);

export default container;
