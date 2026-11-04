import type { TransactionClient } from "@payvo/database";
import { inject, injectable } from "inversify";
import { SessionRepository } from "../repository/session.repository.js";

@injectable()
export class SessionContract {
  constructor(
    @inject(SessionRepository) private readonly sessionRepo: SessionRepository,
  ) {}

  async revokeUserSessions(
    userId: string,
    revokedAt: Date,
    db: TransactionClient,
  ): Promise<void> {
    await this.sessionRepo.revokeUserSessions(userId, revokedAt, db);
  }
}
