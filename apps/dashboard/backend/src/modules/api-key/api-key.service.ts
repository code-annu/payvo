import { dbTransaction, type TransactionClient } from "@payvo/database";
import {
  generateApiKeyCredentials,
  hashApiKeySecret,
} from "@payvo/shared/crypto";
import { inject, injectable } from "inversify";
import type {
  ApiKeyInput,
  ApiKeyOutput,
  GeneratedApiKeyOutput,
  RotateApiKeyInput,
} from "./api-key.dto.js";
import {
  ActiveApiKeyAlreadyExistsError,
  ApiKeyNotFoundError,
  NoActiveApiKeyError,
} from "./api-key.error.js";
import { ApiKeyRepository } from "./repository/api-key.repository.js";
import MerchantContract from "../merchant/contract/merchant.contract.js";

@injectable()
export class ApiKeyService {
  constructor(
    @inject(ApiKeyRepository)
    private readonly apiKeyRepository: ApiKeyRepository,
    @inject(MerchantContract)
    private readonly merchantContract: MerchantContract,
  ) {}

  async generateApiKey(input: ApiKeyInput): Promise<GeneratedApiKeyOutput> {
    await this.merchantContract.getActiveMerchantOwnedByUser(input);

    return await dbTransaction(async (tx) => {
      if (await this.apiKeyRepository.findActive(input.merchantId, tx)) {
        throw new ActiveApiKeyAlreadyExistsError();
      }
      return this.createApiKey(input.merchantId, tx);
    });
  }

  async getActiveApiKey(input: ApiKeyInput): Promise<ApiKeyOutput> {
    await this.merchantContract.getActiveMerchantOwnedByUser(input);
    const apiKey = await this.apiKeyRepository.findActive(input.merchantId);
    if (!apiKey) throw new NoActiveApiKeyError();
    return apiKey;
  }

  async listApiKeys(input: ApiKeyInput): Promise<ApiKeyOutput[]> {
    await this.merchantContract.getActiveMerchantOwnedByUser(input);
    return this.apiKeyRepository.findAllByMerchantId(input.merchantId);
  }

  async revokeApiKey(
    input: ApiKeyInput & { apiKeyId: string },
  ): Promise<ApiKeyOutput> {
    await this.merchantContract.getActiveMerchantOwnedByUser(input);
    const apiKey = await this.apiKeyRepository.revokeById(
      input.apiKeyId,
      input.merchantId,
      new Date(),
    );
    if (!apiKey) throw new ApiKeyNotFoundError();
    return apiKey;
  }

  async rotateApiKey(input: RotateApiKeyInput): Promise<GeneratedApiKeyOutput> {
    await this.merchantContract.getActiveMerchantOwnedByUser(input);

    return await dbTransaction(async (tx) => {
      const current = await this.apiKeyRepository.findActive(
        input.merchantId,
        tx,
      );
      if (!current) throw new NoActiveApiKeyError();

      const now = new Date();
      await this.apiKeyRepository.updateOldKeyForRotation(
        { id: current.id, strategy: input.oldKeyRevokeStrategy, now },
        tx,
      );
      return this.createApiKey(input.merchantId, tx);
    });
  }

  private async createApiKey(
    merchantId: string,
    tx: TransactionClient,
  ): Promise<GeneratedApiKeyOutput> {
    const credentials = generateApiKeyCredentials();
    const apiKey = await this.apiKeyRepository.create(
      {
        merchantId,
        keyId: credentials.keyId,
        secretHash: hashApiKeySecret(credentials.keySecret),
      },
      tx,
    );
    return { ...apiKey, keySecret: credentials.keySecret };
  }
}
