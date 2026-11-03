import { authModule } from "@/modules/auth/auth.module.js";
import { accountModule } from "@/modules/account/account.module.js";
import { Container } from "inversify";

export const container = new Container();
container.load(authModule);
container.load(accountModule);

export default container;
