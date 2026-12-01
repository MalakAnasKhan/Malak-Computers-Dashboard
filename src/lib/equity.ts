import { Prisma, type PrismaClient } from "@prisma/client";
import {
  allocateIndirectExpenseAcrossShareholders,
  allocateProfitAcrossShareholders,
} from "./calculations";

type DbClient = PrismaClient | Prisma.TransactionClient;

/**
 * Finds the active EquitySnapshot for a given target date using half-open intervals:
 * effectiveFrom <= targetDate AND (effectiveTo > targetDate OR effectiveTo IS NULL)
 */
export async function findEquitySnapshotForDate(db: DbClient, targetDate: Date) {
  const snapshot = await db.equitySnapshot.findFirst({
    where: {
      effectiveFrom: { lte: targetDate },
      OR: [{ effectiveTo: { gt: targetDate } }, { effectiveTo: null }],
    },
    orderBy: { effectiveFrom: "desc" },
    include: {
      allocations: {
        include: {
          shareholder: true,
        },
      },
    },
  });

  if (snapshot) {
    return snapshot;
  }

  // Fallback to earliest snapshot if a backdated entry precedes the very first snapshot
  return db.equitySnapshot.findFirst({
    orderBy: { effectiveFrom: "asc" },
    include: {
      allocations: {
        include: {
          shareholder: true,
        },
      },
    },
  });
}

export async function generateSaleProfitAllocations(
  db: DbClient,
  saleId: string,
  saleDate: Date,
  netProfitPkr: Prisma.Decimal,
) {
  const snapshot = await findEquitySnapshotForDate(db, saleDate);
  if (!snapshot || snapshot.allocations.length === 0) {
    throw new Error(
      `No active EquitySnapshot found for sale date ${saleDate.toISOString()}`,
    );
  }

  const allocatedRows = allocateProfitAcrossShareholders(
    netProfitPkr,
    snapshot.allocations.map((a) => ({
      shareholderId: a.shareholderId,
      percentage: a.percentage,
      isOwner: a.shareholder.isOwner,
    })),
  );

  await db.saleProfitAllocation.createMany({
    data: allocatedRows.map((row) => ({
      saleId,
      shareholderId: row.shareholderId,
      equityPercent: row.equityPercent,
      profitAmountPkr: row.profitAmountPkr,
    })),
  });

  return allocatedRows;
}

export async function generateIndirectExpenseAllocations(
  db: DbClient,
  expenseId: string,
  expenseDate: Date,
  amountPkr: Prisma.Decimal,
  deductFromProfit: boolean,
) {
  const snapshot = await findEquitySnapshotForDate(db, expenseDate);
  if (!snapshot || snapshot.allocations.length === 0) {
    throw new Error(
      `No active EquitySnapshot found for expense date ${expenseDate.toISOString()}`,
    );
  }

  const allocatedRows = allocateIndirectExpenseAcrossShareholders(
    amountPkr,
    deductFromProfit,
    snapshot.allocations.map((a) => ({
      shareholderId: a.shareholderId,
      percentage: a.percentage,
      isOwner: a.shareholder.isOwner,
    })),
  );

  await db.indirectExpenseAllocation.createMany({
    data: allocatedRows.map((row) => ({
      expenseId,
      shareholderId: row.shareholderId,
      percentage: row.percentage,
      deductedAmountPkr: row.deductedAmountPkr,
    })),
  });

  return allocatedRows;
}
