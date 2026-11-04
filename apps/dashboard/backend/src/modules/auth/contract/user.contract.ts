import { inject, injectable } from "inversify";
import type { TransactionClient } from "@payvo/database";
import { UserRepository } from "../repository/user.repository.js";

@injectable()
export class UserContract {
  constructor(@inject(UserRepository) private readonly userRepo: UserRepository) {}

  async getUserById(userId: string) {
    return this.userRepo.findById(userId);
  }

  async deleteUser(userId: string, deletedAt: Date, db: TransactionClient) {
    return this.userRepo.softDelete(userId, deletedAt, db);
  }
}
