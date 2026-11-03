import * as userProfileSchema from "@payvo/shared/schema";
import z from "zod";

export const CreateUserProfileSchema = {
  body: z.strictObject({
    fullname: userProfileSchema.FullnameSchema.nonempty(
      "fullname cannot be empty",
    ),
    phoneNumber: userProfileSchema.PhoneNumberSchema,
    companyName: userProfileSchema.CompanyNameSchema,
    profilePictureUrl: userProfileSchema.ProfilePictureUrlSchema,
    preferredLanguageCode:
      userProfileSchema.PreferredLanguageCodeSchema.nonempty(
        "preferred language code cannot be empty",
      ),
    preferredCurrencyCode:
      userProfileSchema.PreferredCurrencyCodeSchema.nonempty(
        "preferred currency code cannot be empty",
      ),
    theme: userProfileSchema.UserThemeSchema,
  }),
};

export const UpdateUserProfileSchema = {
  body: CreateUserProfileSchema.body
    .partial()
    .refine(
      (data) => Object.keys(data).length > 0,
      "At least one field must be provided for update",
    ),
};
