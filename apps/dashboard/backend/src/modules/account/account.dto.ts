import z from "zod";
import {
  CreateUserProfileSchema,
  UpdateUserProfileSchema,
} from "./account.schema.js";

export type CreateUserProfileInput = z.infer<
  typeof CreateUserProfileSchema.body
> & { userId: string };

export type UpdateUserProfileInput = z.infer<
  typeof UpdateUserProfileSchema.body
>;

export type UserProfileOutput = {
  userId: string;
  fullname: string;
  phoneNumber: string | null;
  phoneVerifiedAt: Date | null;
  companyName: string | null;
  profilePictureUrl: string | null;
  preferredLanguageCode: string;
  preferredCurrencyCode: string;
  theme: "LIGHT" | "DARK" | "SYSTEM";
};
