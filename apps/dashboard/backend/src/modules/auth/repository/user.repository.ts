import type { TransactionClient } from "@payvo/database";
import { prisma } from "@payvo/database";
import { injectable } from "inversify";

@injectable()
export class UserRepository {
  async findById(userId: string) {
    return prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, email: true, emailVerifiedAt: true },
    });
  }

  async findByEmail(
    email: string,
    db: TransactionClient,
  ): Promise<{ id: string; passwordHash: string } | null> {
    return db.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, deletedAt: null },
      select: { id: true, passwordHash: true },
    });
  }

  async create(
    input: { email: string; passwordHash: string },
    db: TransactionClient,
  ): Promise<{ id: string }> {
    return db.user.create({
      data: { email: input.email, passwordHash: input.passwordHash },
      select: { id: true },
    });
  }

  async softDelete(
    userId: string,
    deletedAt: Date,
    db: TransactionClient,
  ): Promise<void> {
    await db.user.update({
      where: { id: userId, deletedAt: null },
      data: { deletedAt },
    });
  }
}
