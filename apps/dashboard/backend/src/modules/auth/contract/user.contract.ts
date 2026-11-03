import { inject, injectable } from "inversify";
import { UserRepository } from "../repository/user.repository.js";

@injectable()
export class UserContract {
  constructor(@inject(UserRepository) private readonly userRepo: UserRepository) {}

  async getUserById(userId: string) {
    return this.userRepo.findById(userId);
  }
}
