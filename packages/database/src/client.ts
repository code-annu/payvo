import { databaseConfig } from "@payvo/config/database";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { Prisma, PrismaClient } from "./generated/prisma/client.js";

const pool = new pg.Pool({ connectionString: databaseConfig.url });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

export { prisma };

export async function dbTransaction<T>(
  callback: (tx: TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(callback);
}

export type TransactionClient = Prisma.TransactionClient;
