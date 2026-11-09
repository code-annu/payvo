import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TransactionClient } from "@payvo/database";
import { ProfileNotFoundError } from "../account.error.js";
import { DeleteAccountUsecase } from "../usecase/DeleteAccountUsecase.js";

const mocks = vi.hoisted(() => ({ dbTransaction: vi.fn() }));
vi.mock("@payvo/database", () => ({ dbTransaction: mocks.dbTransaction }));

describe("DeleteAccountUsecase", () => {
  const tx = {} as TransactionClient;
  const revokeUserSessions = vi.fn();
  const deleteUser = vi.fn();
  const findProfileByUserId = vi.fn();
  const deleteProfile = vi.fn();
  const usecase = new DeleteAccountUsecase(
    { deleteUser } as never,
    { revokeUserSessions } as never,
    { findProfileByUserId, deleteProfile } as never,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.dbTransaction.mockImplementation(
      (callback: (transaction: TransactionClient) => Promise<void>) =>
        callback(tx),
    );
    revokeUserSessions.mockResolvedValue(undefined);
    deleteUser.mockResolvedValue(undefined);
    findProfileByUserId.mockResolvedValue({ userId: "user-id" });
    deleteProfile.mockResolvedValue(undefined);
  });

  it("revokes sessions, soft deletes the user, and deletes the profile in one transaction", async () => {
    const calls: string[] = [];
    revokeUserSessions.mockImplementation(async () => void calls.push("sessions"));
    deleteUser.mockImplementation(async () => void calls.push("user"));
    deleteProfile.mockImplementation(async () => void calls.push("profile"));

    await usecase.execute("user-id");

    expect(mocks.dbTransaction).toHaveBeenCalledOnce();
    expect(findProfileByUserId).toHaveBeenCalledWith("user-id", tx);
    expect(calls).toEqual(["sessions", "user", "profile"]);
    expect(revokeUserSessions).toHaveBeenCalledWith(
      "user-id",
      expect.any(Date),
      tx,
    );
    const timestamp = revokeUserSessions.mock.calls[0]![1];
    expect(deleteUser).toHaveBeenCalledWith("user-id", timestamp, tx);
    expect(deleteProfile).toHaveBeenCalledWith("user-id", tx);
  });

  it("throws profile not found before changing account data", async () => {
    findProfileByUserId.mockResolvedValue(null);

    await expect(usecase.execute("user-id")).rejects.toBeInstanceOf(
      ProfileNotFoundError,
    );

    expect(revokeUserSessions).not.toHaveBeenCalled();
    expect(deleteUser).not.toHaveBeenCalled();
    expect(deleteProfile).not.toHaveBeenCalled();
  });

  it("does not continue when session revocation fails", async () => {
    const error = new Error("revocation failed");
    revokeUserSessions.mockRejectedValue(error);

    await expect(usecase.execute("user-id")).rejects.toBe(error);

    expect(deleteUser).not.toHaveBeenCalled();
    expect(deleteProfile).not.toHaveBeenCalled();
  });

  it("does not delete the profile when marking the user deleted fails", async () => {
    const error = new Error("user update failed");
    deleteUser.mockRejectedValue(error);

    await expect(usecase.execute("user-id")).rejects.toBe(error);

    expect(revokeUserSessions).toHaveBeenCalledOnce();
    expect(deleteProfile).not.toHaveBeenCalled();
  });
});
