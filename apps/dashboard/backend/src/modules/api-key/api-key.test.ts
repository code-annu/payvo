import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TransactionClient } from "@payvo/database";
import {
  ActiveApiKeyAlreadyExistsError,
  ApiKeyNotFoundError,
  NoActiveApiKeyError,
} from "./api-key.error.js";
import { ApiKeyService } from "./api-key.service.js";
import type { ApiKeyRepository } from "./repository/api-key.repository.js";
import type MerchantContract from "../merchant/contract/merchant.contract.js";

const mocks = vi.hoisted(() => ({
  dbTransaction: vi.fn(),
  generateApiKeyCredentials: vi.fn(),
  hashApiKeySecret: vi.fn(),
}));

vi.mock("@payvo/database", () => ({ dbTransaction: mocks.dbTransaction }));
vi.mock("@payvo/shared/crypto", () => ({
  generateApiKeyCredentials: mocks.generateApiKeyCredentials,
  hashApiKeySecret: mocks.hashApiKeySecret,
}));

describe("ApiKeyService", () => {
  const tx = {} as TransactionClient;
  const input = { userId: "user-id", merchantId: "merchant-id" };
  const credentials = { keyId: "pvo_test-id", keySecret: "one-time-secret" };
  const activeKey = {
    id: "api-key-id",
    keyId: credentials.keyId,
    keySecret: null,
    status: "ACTIVE" as const,
    graceEndsAt: null,
    revokedAt: null,
    lastUsedAt: null,
  };
  const findActive = vi.fn();
  const findAllByMerchantId = vi.fn();
  const create = vi.fn();
  const updateOldKeyForRotation = vi.fn();
  const revokeById = vi.fn();
  const getActiveMerchantOwnedByUser = vi.fn();
  const repository = {
    findActive,
    findAllByMerchantId,
    create,
    updateOldKeyForRotation,
    revokeById,
  } as unknown as ApiKeyRepository;
  const merchantContract = {
    getActiveMerchantOwnedByUser,
  } as unknown as MerchantContract;
  const service = new ApiKeyService(repository, merchantContract);

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.dbTransaction.mockImplementation(
      (callback: (transaction: TransactionClient) => Promise<unknown>) =>
        callback(tx),
    );
    mocks.generateApiKeyCredentials.mockReturnValue(credentials);
    mocks.hashApiKeySecret.mockReturnValue("hashed-secret");
    getActiveMerchantOwnedByUser.mockResolvedValue({ id: input.merchantId });
    findActive.mockResolvedValue(null);
    findAllByMerchantId.mockResolvedValue([activeKey]);
    create.mockResolvedValue(activeKey);
    updateOldKeyForRotation.mockResolvedValue(undefined);
    revokeById.mockResolvedValue({ ...activeKey, status: "REVOKED" });
  });

  describe("generateApiKey", () => {
    it("creates a key and returns its secret once", async () => {
      await expect(service.generateApiKey(input)).resolves.toEqual({
        ...activeKey,
        keySecret: credentials.keySecret,
      });

      expect(getActiveMerchantOwnedByUser).toHaveBeenCalledWith(input);
      expect(mocks.dbTransaction).toHaveBeenCalledOnce();
      expect(findActive).toHaveBeenCalledWith(input.merchantId, tx);
      expect(mocks.generateApiKeyCredentials).toHaveBeenCalledOnce();
      expect(mocks.hashApiKeySecret).toHaveBeenCalledWith(
        credentials.keySecret,
      );
      expect(create).toHaveBeenCalledWith(
        {
          merchantId: input.merchantId,
          keyId: credentials.keyId,
          secretHash: "hashed-secret",
        },
        tx,
      );
    });

    it("rejects creation when an active key already exists", async () => {
      findActive.mockResolvedValue(activeKey);

      await expect(service.generateApiKey(input)).rejects.toBeInstanceOf(
        ActiveApiKeyAlreadyExistsError,
      );
      expect(create).not.toHaveBeenCalled();
    });
  });

  describe("getActiveApiKey", () => {
    it("returns the active key without a secret hash or raw secret", async () => {
      findActive.mockResolvedValue(activeKey);

      await expect(service.getActiveApiKey(input)).resolves.toEqual(activeKey);
      expect(findActive).toHaveBeenCalledWith(input.merchantId);
      expect(getActiveMerchantOwnedByUser).toHaveBeenCalledWith(input);
    });

    it("throws when no active key exists", async () => {
      await expect(service.getActiveApiKey(input)).rejects.toBeInstanceOf(
        NoActiveApiKeyError,
      );
    });
  });

  describe("listApiKeys", () => {
    it("returns all keys for the owned merchant", async () => {
      await expect(service.listApiKeys(input)).resolves.toEqual([activeKey]);
      expect(getActiveMerchantOwnedByUser).toHaveBeenCalledWith(input);
      expect(findAllByMerchantId).toHaveBeenCalledWith(input.merchantId);
    });
  });

  describe("rotateApiKey", () => {
    it("moves the old key into its 24-hour grace period and returns a new key", async () => {
      findActive.mockResolvedValue(activeKey);

      await expect(
        service.rotateApiKey({ ...input, oldKeyRevokeStrategy: "24_HOURS" }),
      ).resolves.toEqual({ ...activeKey, keySecret: credentials.keySecret });

      expect(mocks.dbTransaction).toHaveBeenCalledOnce();
      expect(findActive).toHaveBeenCalledWith(input.merchantId, tx);
      expect(updateOldKeyForRotation).toHaveBeenCalledWith(
        {
          id: activeKey.id,
          strategy: "24_HOURS",
          now: expect.any(Date),
        },
        tx,
      );
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ secretHash: "hashed-secret" }),
        tx,
      );
    });

    it("supports immediate revocation", async () => {
      findActive.mockResolvedValue(activeKey);

      await service.rotateApiKey({
        ...input,
        oldKeyRevokeStrategy: "IMMEDIATELY",
      });

      expect(updateOldKeyForRotation).toHaveBeenCalledWith(
        expect.objectContaining({ strategy: "IMMEDIATELY" }),
        tx,
      );
    });

    it("throws without changing anything when no active key exists", async () => {
      await expect(
        service.rotateApiKey({ ...input, oldKeyRevokeStrategy: "IMMEDIATELY" }),
      ).rejects.toBeInstanceOf(NoActiveApiKeyError);

      expect(updateOldKeyForRotation).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
    });
  });

  describe("revokeApiKey", () => {
    const revokeInput = { ...input, apiKeyId: activeKey.id };

    it("revokes a key belonging to the owned merchant", async () => {
      const revokedKey = { ...activeKey, status: "REVOKED" as const };
      revokeById.mockResolvedValue(revokedKey);

      await expect(service.revokeApiKey(revokeInput)).resolves.toEqual(
        revokedKey,
      );

      expect(getActiveMerchantOwnedByUser).toHaveBeenCalledWith(revokeInput);
      expect(revokeById).toHaveBeenCalledWith(
        activeKey.id,
        input.merchantId,
        expect.any(Date),
      );
    });

    it("throws when the key does not belong to the merchant or is already revoked", async () => {
      revokeById.mockResolvedValue(null);

      await expect(service.revokeApiKey(revokeInput)).rejects.toBeInstanceOf(
        ApiKeyNotFoundError,
      );
    });
  });
});
