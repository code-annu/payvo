import { prisma } from "@payvo/database";
import type { TransactionClient } from "@payvo/database";
import { injectable } from "inversify";
import type {
  CreateUserProfileInput,
  UpdateUserProfileInput,
  UserProfileOutput,
} from "../account.dto.js";

const profileSelect = {
  userId: true,
  fullname: true,
  phoneNumber: true,
  phoneVerifiedAt: true,
  companyName: true,
  profilePictureUrl: true,
  preferredLanguageCode: true,
  preferredCurrencyCode: true,
  theme: true,
} as const;

@injectable()
export class AccountRepository {
  async deleteProfile(userId: string, db: TransactionClient): Promise<void> {
    await db.userProfile.deleteMany({ where: { userId } });
  }

  async findProfileByUserId(
    userId: string,
    db: TransactionClient = prisma,
  ): Promise<{ userId: string } | null> {
    return db.userProfile.findUnique({
      where: { userId },
      select: { userId: true },
    });
  }

  async createProfile(
    input: CreateUserProfileInput,
  ): Promise<UserProfileOutput> {
    return prisma.userProfile.create({
      data: {
        userId: input.userId,
        fullname: input.fullname,
        phoneNumber: input.phoneNumber ?? null,
        companyName: input.companyName ?? null,
        profilePictureUrl: input.profilePictureUrl ?? null,
        preferredLanguageCode: input.preferredLanguageCode,
        preferredCurrencyCode: input.preferredCurrencyCode,
        theme: input.theme,
      },
      select: profileSelect,
    });
  }

  async getProfileByUserId(userId: string): Promise<UserProfileOutput | null> {
    return prisma.userProfile.findUnique({
      where: { userId },
      select: profileSelect,
    });
  }

  async updateProfile(
    userId: string,
    input: UpdateUserProfileInput,
  ): Promise<UserProfileOutput> {
    return prisma.userProfile.update({
      where: { userId },
      data: {
        ...(input.fullname !== undefined && { fullname: input.fullname }),
        ...(input.phoneNumber !== undefined && {
          phoneNumber: input.phoneNumber,
        }),
        ...(input.companyName !== undefined && {
          companyName: input.companyName,
        }),
        ...(input.profilePictureUrl !== undefined && {
          profilePictureUrl: input.profilePictureUrl,
        }),
        ...(input.preferredLanguageCode !== undefined && {
          preferredLanguageCode: input.preferredLanguageCode,
        }),
        ...(input.preferredCurrencyCode !== undefined && {
          preferredCurrencyCode: input.preferredCurrencyCode,
        }),
        ...(input.theme !== undefined && { theme: input.theme }),
      },
      select: profileSelect,
    });
  }
}
