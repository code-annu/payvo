import { beforeEach, describe, expect, it, vi } from "vitest";
import { MerchantService } from "./merchant.service.js";
import {
  MerchantNotFoundError,
  MerchantStatusConflictError,
} from "./merchant.error.js";
import type { MerchantRepository } from "./repository/merchant.repository.js";

vi.mock("@payvo/shared/crypto", () => ({
  generateAlphaNumericId: vi.fn(),
}));
import { generateAlphaNumericId } from "@payvo/shared/crypto";

describe("MerchantService", () => {
  const findByMid = vi.fn();
  const create = vi.fn();
  const findByIdAndUserId = vi.fn();
  const findAllByUserId = vi.fn();
  const updateStatusIfCurrent = vi.fn();
  const repository = {
    findByMid,
    create,
    findByIdAndUserId,
    findAllByUserId,
    updateStatusIfCurrent,
  } as unknown as MerchantRepository;
  const service = new MerchantService(repository);
  const merchant = {
    id: "merchant-id",
    mid: "merchantmid",
    userId: "user-1",
    closedAt: null,
    status: "ACTIVE" as const,
  };
  const input = { userId: "user-1", merchantId: "merchant-id" };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(generateAlphaNumericId).mockReturnValue("merchantmid");
    findByMid.mockResolvedValue(null);
    create.mockResolvedValue(merchant);
    findByIdAndUserId.mockResolvedValue({ ...merchant });
    findAllByUserId.mockResolvedValue([merchant]);
    updateStatusIfCurrent.mockResolvedValue(merchant);
  });

  it("creates a merchant with a unique generated MID", async () => {
    findByMid.mockResolvedValueOnce({ id: "existing" }).mockResolvedValueOnce(null);

    await expect(service.createMerchant({ userId: input.userId })).resolves.toEqual(
      merchant,
    );

    expect(findByMid).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledWith(input.userId, "merchantmid");
  });

  it("gets a merchant only through the owning user", async () => {
    await expect(service.getMerchant(input)).resolves.toEqual(merchant);
    expect(findByIdAndUserId).toHaveBeenCalledWith(input.merchantId, input.userId);
  });

  it("throws not found when the merchant is not owned by the user", async () => {
    findByIdAndUserId.mockResolvedValue(null);
    await expect(service.getMerchant(input)).rejects.toBeInstanceOf(
      MerchantNotFoundError,
    );
  });

  it("returns the user's merchants", async () => {
    await expect(service.getUserMerchants(input.userId)).resolves.toEqual([merchant]);
    expect(findAllByUserId).toHaveBeenCalledWith(input.userId);
  });

  it("closes an active owned merchant", async () => {
    const closed = { ...merchant, status: "CLOSED" as const, closedAt: new Date() };
    updateStatusIfCurrent.mockResolvedValue(closed);

    await expect(service.closeMerchant(input)).resolves.toEqual(closed);
    expect(updateStatusIfCurrent).toHaveBeenCalledWith(
      expect.objectContaining({
        merchantId: input.merchantId,
        userId: input.userId,
        currentStatus: "ACTIVE",
        status: "CLOSED",
        closedAt: expect.any(Date),
      }),
    );
  });

  it("rejects closing a merchant that is not active", async () => {
    findByIdAndUserId.mockResolvedValue({ ...merchant, status: "CLOSED" });
    await expect(service.closeMerchant(input)).rejects.toBeInstanceOf(
      MerchantStatusConflictError,
    );
    expect(updateStatusIfCurrent).not.toHaveBeenCalled();
  });

  it("activates a closed owned merchant", async () => {
    const closed = { ...merchant, status: "CLOSED" as const, closedAt: new Date() };
    const active = { ...merchant, status: "ACTIVE" as const, closedAt: null };
    findByIdAndUserId.mockResolvedValue(closed);
    updateStatusIfCurrent.mockResolvedValue(active);

    await expect(service.activateMerchant(input)).resolves.toEqual(active);
    expect(updateStatusIfCurrent).toHaveBeenCalledWith({
      merchantId: input.merchantId,
      userId: input.userId,
      currentStatus: "CLOSED",
      status: "ACTIVE",
      closedAt: null,
    });
  });

  it("rejects activating a merchant that is already active", async () => {
    await expect(service.activateMerchant(input)).rejects.toBeInstanceOf(
      MerchantStatusConflictError,
    );
    expect(updateStatusIfCurrent).not.toHaveBeenCalled();
  });

  it("reports a status conflict when a concurrent transition wins", async () => {
    updateStatusIfCurrent.mockResolvedValue(null);
    await expect(service.closeMerchant(input)).rejects.toBeInstanceOf(
      MerchantStatusConflictError,
    );
  });
});
