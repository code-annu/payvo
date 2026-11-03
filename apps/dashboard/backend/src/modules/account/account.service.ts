import { inject, injectable } from "inversify";
import {
  ProfileAlreadyExistsError,
  ProfileNotFoundError,
} from "./account.error.js";
import type {
  CreateUserProfileInput,
  UpdateUserProfileInput,
  UserProfileOutput,
} from "./account.dto.js";
import { AccountRepository } from "./repository/account.repository.js";

@injectable()
export class AccountService {
  constructor(
    @inject(AccountRepository)
    private readonly accountRepository: AccountRepository,
  ) {}

  async createUserProfile(
    input: CreateUserProfileInput,
  ): Promise<UserProfileOutput> {
    const existingProfile = await this.accountRepository.findProfileByUserId(
      input.userId,
    );
    if (existingProfile) throw new ProfileAlreadyExistsError();

    return this.accountRepository.createProfile(input);
  }

  async getUserProfile(userId: string): Promise<UserProfileOutput> {
    const profile = await this.accountRepository.getProfileByUserId(userId);
    if (!profile) throw new ProfileNotFoundError();

    return profile;
  }

  async updateUserProfile(
    userId: string,
    input: UpdateUserProfileInput,
  ): Promise<UserProfileOutput> {
    const existingProfile = await this.accountRepository.findProfileByUserId(
      userId,
    );
    if (!existingProfile) throw new ProfileNotFoundError();

    return this.accountRepository.updateProfile(userId, input);
  }
}
