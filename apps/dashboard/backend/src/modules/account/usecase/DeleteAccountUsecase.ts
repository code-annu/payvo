import { dbTransaction } from "@payvo/database";
import { inject, injectable } from "inversify";
import { SessionContract } from "../../auth/contract/session.contract.js";
import { UserContract } from "../../auth/contract/user.contract.js";
import { AccountRepository } from "../repository/account.repository.js";
import { ProfileNotFoundError } from "../account.error.js";

@injectable()
export class DeleteAccountUsecase {
  constructor(
    @inject(UserContract) private readonly userContract: UserContract,
    @inject(SessionContract) private readonly sessionContract: SessionContract,
    @inject(AccountRepository)
    private readonly accountRepository: AccountRepository,
  ) {}

  async execute(userId: string): Promise<void> {
    const now = new Date();

    await dbTransaction(async (tx) => {
      const profile = await this.accountRepository.findProfileByUserId(
        userId,
        tx,
      );
      if (!profile) throw new ProfileNotFoundError();

      await this.sessionContract.revokeUserSessions(userId, now, tx);
      await this.userContract.deleteUser(userId, now, tx);
      await this.accountRepository.deleteProfile(userId, tx);
    });
  }
}
