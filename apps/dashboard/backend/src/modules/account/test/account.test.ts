import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ProfileAlreadyExistsError,
  ProfileNotFoundError,
} from "../account.error.js";
import { AccountService } from "../account.service.js";
import type { AccountRepository } from "../repository/account.repository.js";

describe("AccountService", () => {
  const findProfileByUserId = vi.fn();
  const createProfile = vi.fn();
  const getProfileByUserId = vi.fn();
  const updateProfile = vi.fn();
  const repository = {
    findProfileByUserId,
    createProfile,
    getProfileByUserId,
    updateProfile,
  } as unknown as AccountRepository;
  const service = new AccountService(repository);
  const input = {
    userId: "user-id",
    fullname: "Taylor Example",
    phoneNumber: null,
    companyName: "Example Co",
    profilePictureUrl: null,
    preferredLanguageCode: "en",
    preferredCurrencyCode: "USD",
    theme: "SYSTEM" as const,
  };
  const profile = { ...input, phoneVerifiedAt: null };

  beforeEach(() => {
    vi.clearAllMocks();
    findProfileByUserId.mockResolvedValue(null);
    createProfile.mockResolvedValue(profile);
    getProfileByUserId.mockResolvedValue(profile);
    updateProfile.mockResolvedValue(profile);
  });

  describe("createUserProfile", () => {
    it("creates and returns a profile when one does not already exist", async () => {
      await expect(service.createUserProfile(input)).resolves.toEqual(profile);

      expect(findProfileByUserId).toHaveBeenCalledWith(input.userId);
      expect(createProfile).toHaveBeenCalledWith(input);
    });

    it("rejects creation when the user already has a profile", async () => {
      findProfileByUserId.mockResolvedValue({ userId: input.userId });

      await expect(service.createUserProfile(input)).rejects.toBeInstanceOf(
        ProfileAlreadyExistsError,
      );
      expect(createProfile).not.toHaveBeenCalled();
    });
  });

  describe("getUserProfile", () => {
    it("returns the user's profile", async () => {
      await expect(service.getUserProfile(input.userId)).resolves.toEqual(
        profile,
      );
      expect(getProfileByUserId).toHaveBeenCalledWith(input.userId);
    });

    it("throws when the user has no profile", async () => {
      getProfileByUserId.mockResolvedValue(null);

      await expect(
        service.getUserProfile(input.userId),
      ).rejects.toBeInstanceOf(ProfileNotFoundError);
    });
  });

  describe("updateUserProfile", () => {
    it("updates and returns the user's profile", async () => {
      const update = { fullname: "Taylor Updated" };
      findProfileByUserId.mockResolvedValue({ userId: input.userId });

      await expect(
        service.updateUserProfile(input.userId, update),
      ).resolves.toEqual(profile);
      expect(findProfileByUserId).toHaveBeenCalledWith(input.userId);
      expect(updateProfile).toHaveBeenCalledWith(input.userId, update);
    });

    it("throws when the user has no profile to update", async () => {
      findProfileByUserId.mockResolvedValue(null);

      await expect(
        service.updateUserProfile(input.userId, { fullname: "Taylor Updated" }),
      ).rejects.toBeInstanceOf(ProfileNotFoundError);
      expect(updateProfile).not.toHaveBeenCalled();
    });
  });
});
