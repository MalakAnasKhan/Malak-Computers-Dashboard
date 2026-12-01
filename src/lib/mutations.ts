import bcrypt from "bcryptjs";
import { BatchStatus, Prisma, UserRole } from "@prisma/client";
import { prisma } from "./prisma";
import type { AuthenticatedUser } from "./rbac";
import { recordAuditLog } from "./audit";
import {
  computeBatchCosts,
  computeSaleFinancials,
  derivePaymentStatus,
  formatNextBatchCode,
  formatNextExpenseCode,
  roundCurrency,
  toDecimal,
  toUtcStartOfDay,
} from "./calculations";
import {
  generateIndirectExpenseAllocations,
  generateSaleProfitAllocations,
} from "./equity";
import {
  createBatchSchema,
  createCapitalTransactionSchema,
  createEquitySnapshotSchema,
  createIndirectExpenseSchema,
  createSaleSchema,
  createShareholderSchema,
  createSplitComboSaleSchema,
  updateBatchStatusSchema,
  updateIndirectExpenseSchema,
  updateSalePaymentSchema,
} from "./validations";

export async function createInventoryBatch(
  admin: AuthenticatedUser,
  rawInput: unknown,
) {
  const input = createBatchSchema.parse(rawInput);
  const purchaseDate = toUtcStartOfDay(input.purchaseDate);
  const yearTwoDigits = String(purchaseDate.getUTCFullYear()).slice(-2);

  const costs = computeBatchCosts({
    quantityPurchased: input.quantityPurchased,
    unitPriceCny: input.unitPriceCny,
    exchangeRate: input.exchangeRate,
    basePricePkr: input.basePricePkr,
    chinaDeliveryPkr: input.chinaDeliveryPkr,
    internationalDeliveryPkr: input.internationalDeliveryPkr,
    pakistanDeliveryPkr: input.pakistanDeliveryPkr,
    otherExpensePkr: input.otherExpensePkr,
  });

  return prisma.$transaction(async (tx) => {
    const existing = await tx.inventoryBatch.findMany({
      select: { batchCode: true },
    });
    const batchCode = formatNextBatchCode(
      existing.map((b) => b.batchCode),
      yearTwoDigits,
    );

    const batch = await tx.inventoryBatch.create({
      data: {
        batchCode,
        purchaseDate,
        arrivedAt: input.status === "IN_STOCK" ? purchaseDate : null,
        supplier: input.supplier,
        productName: input.productName,
        category: input.category,
        quantityPurchased: input.quantityPurchased,
        quantityRemaining: input.quantityPurchased,
        unitPriceCny: input.unitPriceCny ? toDecimal(input.unitPriceCny) : null,
        exchangeRate: input.exchangeRate ? toDecimal(input.exchangeRate) : null,
        basePricePkr: costs.basePricePkr,
        chinaDeliveryPkr: costs.chinaDeliveryPkr,
        internationalDeliveryPkr: costs.internationalDeliveryPkr,
        pakistanDeliveryPkr: costs.pakistanDeliveryPkr,
        otherExpensePkr: costs.otherExpensePkr,
        totalBatchCostPkr: costs.totalBatchCostPkr,
        unitLandedCostPkr: costs.unitLandedCostPkr,
        status: input.status,
        remarks: input.remarks ?? null,
      },
    });

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "CREATE_BATCH",
      entityType: "InventoryBatch",
      entityId: batch.id,
      details: {
        batchCode: batch.batchCode,
        productName: batch.productName,
        quantityPurchased: batch.quantityPurchased,
        totalBatchCostPkr: batch.totalBatchCostPkr.toString(),
      },
    });

    return batch;
  });
}

export async function updateInventoryBatchStatus(
  admin: AuthenticatedUser,
  rawInput: unknown,
) {
  const input = updateBatchStatusSchema.parse(rawInput);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.inventoryBatch.findUnique({
      where: { id: input.batchId },
    });
    if (!existing) {
      throw new Error("Inventory batch not found");
    }

    const updated = await tx.inventoryBatch.update({
      where: { id: input.batchId },
      data: {
        status: input.status,
        arrivedAt:
          input.status === "IN_STOCK" && !existing.arrivedAt
            ? new Date()
            : existing.arrivedAt,
      },
    });

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "UPDATE_BATCH_STATUS",
      entityType: "InventoryBatch",
      entityId: updated.id,
      details: {
        batchCode: updated.batchCode,
        fromStatus: existing.status,
        toStatus: input.status,
      },
    });

    return updated;
  });
}

export async function deleteInventoryBatch(
  admin: AuthenticatedUser,
  batchId: string,
) {
  if (!batchId) throw new Error("Batch ID is required");

  return prisma.$transaction(async (tx) => {
    const batch = await tx.inventoryBatch.findUnique({
      where: { id: batchId },
      include: { _count: { select: { sales: true } } },
    });
    if (!batch) throw new Error("Inventory batch not found");
    if (batch._count.sales > 0) {
      throw new Error(
        "Cannot delete a batch with recorded sales. Delete linked sales first.",
      );
    }

    await tx.inventoryBatch.delete({ where: { id: batchId } });
    await recordAuditLog(tx, {
      userId: admin.id,
      action: "DELETE_BATCH",
      entityType: "InventoryBatch",
      entityId: batchId,
      details: { batchCode: batch.batchCode, productName: batch.productName },
    });
  });
}

export async function createSale(admin: AuthenticatedUser, rawInput: unknown) {
  const input = createSaleSchema.parse(rawInput);
  const saleDate = new Date(`${input.saleDate.slice(0, 10)}T12:00:00.000Z`);

  if (!input.isSplitComponent && input.quantitySold <= 0) {
    throw new Error("Quantity sold must be at least 1 for standard sales");
  }

  return prisma.$transaction(async (tx) => {
    const batch = await tx.inventoryBatch.findUnique({
      where: { id: input.inventoryBatchId },
    });
    if (!batch) throw new Error("Selected inventory batch not found");
    if (batch.quantityRemaining < input.quantitySold) {
      throw new Error(
        `Insufficient stock: requested ${input.quantitySold}, only ${batch.quantityRemaining} remaining`,
      );
    }

    const financials = computeSaleFinancials({
      unitLandedCostPkr: batch.unitLandedCostPkr,
      quantitySold: input.quantitySold,
      sellingPriceTotalPkr: input.sellingPriceTotalPkr,
      customerDeliveryPkr: input.customerDeliveryPkr,
      cogsOverridePkr: input.cogsOverridePkr,
    });

    const amountReceivedPkr = roundCurrency(toDecimal(input.amountReceivedPkr));
    const paymentStatus = derivePaymentStatus(
      financials.sellingPriceTotalPkr,
      amountReceivedPkr,
    );

    const sale = await tx.sale.create({
      data: {
        saleDate,
        inventoryBatchId: batch.id,
        itemDescriptionOverride: input.itemDescriptionOverride || null,
        isSplitComponent: input.isSplitComponent,
        quantitySold: input.quantitySold,
        cogsPkr: financials.cogsPkr,
        sellingPriceTotalPkr: financials.sellingPriceTotalPkr,
        customerDeliveryPkr: financials.customerDeliveryPkr,
        netProfitPkr: financials.netProfitPkr,
        profitMarginPercent: financials.profitMarginPercent,
        amountReceivedPkr,
        paymentStatus,
        paymentMethod: input.paymentMethod,
        customerName: input.customerName,
        shopName: input.shopName || null,
        customerPhone: input.customerPhone || null,
        customerCity: input.customerCity || null,
        remarks: input.remarks || null,
      },
    });

    await generateSaleProfitAllocations(
      tx,
      sale.id,
      saleDate,
      financials.netProfitPkr,
    );

    const newRemaining = batch.quantityRemaining - input.quantitySold;
    const nextStatus: BatchStatus =
      newRemaining <= 0
        ? "SOLD_OUT"
        : newRemaining < batch.quantityPurchased
          ? "PARTIALLY_SOLD"
          : batch.status === "PURCHASED_IN_TRANSIT"
            ? "IN_STOCK"
            : batch.status;

    await tx.inventoryBatch.update({
      where: { id: batch.id },
      data: {
        quantityRemaining: newRemaining,
        status: nextStatus,
        arrivedAt: batch.arrivedAt ?? saleDate,
      },
    });

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "CREATE_SALE",
      entityType: "Sale",
      entityId: sale.id,
      details: {
        batchCode: batch.batchCode,
        quantitySold: input.quantitySold,
        sellingPriceTotalPkr: financials.sellingPriceTotalPkr.toString(),
        netProfitPkr: financials.netProfitPkr.toString(),
      },
    });

    return sale;
  });
}

export async function createSplitComboSale(
  admin: AuthenticatedUser,
  rawInput: unknown,
) {
  const input = createSplitComboSaleSchema.parse(rawInput);
  const saleDate = new Date(`${input.saleDate.slice(0, 10)}T12:00:00.000Z`);

  return prisma.$transaction(async (tx) => {
    const batch = await tx.inventoryBatch.findUnique({
      where: { id: input.inventoryBatchId },
    });
    if (!batch) throw new Error("Inventory batch not found");
    if (batch.quantityRemaining < 1) {
      throw new Error("No remaining combo units available to split");
    }

    const totalAllocatedCogs = input.components.reduce(
      (sum, c) => sum.plus(roundCurrency(toDecimal(c.cogsAllocatedPkr))),
      new Prisma.Decimal(0),
    );
    const diff = totalAllocatedCogs.minus(batch.unitLandedCostPkr).abs();
    if (diff.gt(new Prisma.Decimal("1.00"))) {
      throw new Error(
        `Allocated component COGS (${totalAllocatedCogs.toString()}) must equal batch unit cost (${batch.unitLandedCostPkr.toString()})`,
      );
    }

    const createdSales = [];
    for (let idx = 0; idx < input.components.length; idx++) {
      const comp = input.components[idx];
      const quantitySoldForRow = idx === 0 ? 1 : 0;
      const financials = computeSaleFinancials({
        unitLandedCostPkr: batch.unitLandedCostPkr,
        quantitySold: quantitySoldForRow,
        cogsOverridePkr: comp.cogsAllocatedPkr,
        sellingPriceTotalPkr: comp.sellingPriceTotalPkr,
        customerDeliveryPkr: comp.customerDeliveryPkr,
      });

      const amountReceivedPkr = roundCurrency(toDecimal(comp.amountReceivedPkr));
      const paymentStatus = derivePaymentStatus(
        financials.sellingPriceTotalPkr,
        amountReceivedPkr,
      );

      const sale = await tx.sale.create({
        data: {
          saleDate,
          inventoryBatchId: batch.id,
          itemDescriptionOverride: comp.itemDescriptionOverride,
          isSplitComponent: true,
          quantitySold: quantitySoldForRow,
          cogsPkr: financials.cogsPkr,
          sellingPriceTotalPkr: financials.sellingPriceTotalPkr,
          customerDeliveryPkr: financials.customerDeliveryPkr,
          netProfitPkr: financials.netProfitPkr,
          profitMarginPercent: financials.profitMarginPercent,
          amountReceivedPkr,
          paymentStatus,
          paymentMethod: comp.paymentMethod,
          customerName: comp.customerName,
          shopName: comp.shopName || null,
          customerPhone: comp.customerPhone || null,
          customerCity: comp.customerCity || null,
          remarks: comp.remarks || `Split component ${idx + 1}/${input.components.length}`,
        },
      });

      await generateSaleProfitAllocations(
        tx,
        sale.id,
        saleDate,
        financials.netProfitPkr,
      );
      createdSales.push(sale);
    }

    const newRemaining = batch.quantityRemaining - 1;
    const nextStatus: BatchStatus =
      newRemaining <= 0 ? "SOLD_OUT" : "PARTIALLY_SOLD";

    await tx.inventoryBatch.update({
      where: { id: batch.id },
      data: {
        quantityRemaining: newRemaining,
        status: nextStatus,
        arrivedAt: batch.arrivedAt ?? saleDate,
      },
    });

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "CREATE_SPLIT_COMBO_SALE",
      entityType: "InventoryBatch",
      entityId: batch.id,
      details: {
        batchCode: batch.batchCode,
        componentsCount: createdSales.length,
        saleIds: createdSales.map((s) => s.id),
      },
    });

    return createdSales;
  });
}

export async function updateSalePayment(
  admin: AuthenticatedUser,
  rawInput: unknown,
) {
  const input = updateSalePaymentSchema.parse(rawInput);

  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({ where: { id: input.saleId } });
    if (!sale) throw new Error("Sale record not found");

    const amountReceivedPkr = roundCurrency(toDecimal(input.amountReceivedPkr));
    const paymentStatus = derivePaymentStatus(
      sale.sellingPriceTotalPkr,
      amountReceivedPkr,
    );

    const updated = await tx.sale.update({
      where: { id: sale.id },
      data: {
        amountReceivedPkr,
        paymentStatus,
        ...(input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
      },
    });

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "UPDATE_SALE_PAYMENT",
      entityType: "Sale",
      entityId: sale.id,
      details: {
        previousReceived: sale.amountReceivedPkr.toString(),
        newReceived: amountReceivedPkr.toString(),
        paymentStatus,
      },
    });

    return updated;
  });
}

export async function deleteSale(admin: AuthenticatedUser, saleId: string) {
  if (!saleId) throw new Error("Sale ID is required");

  return prisma.$transaction(async (tx) => {
    const sale = await tx.sale.findUnique({
      where: { id: saleId },
      include: { inventoryBatch: true },
    });
    if (!sale) throw new Error("Sale not found");

    await tx.sale.delete({ where: { id: sale.id } });

    const batch = sale.inventoryBatch;
    const restoredQty = Math.min(
      batch.quantityPurchased,
      batch.quantityRemaining + sale.quantitySold,
    );
    const nextStatus: BatchStatus =
      restoredQty <= 0
        ? "SOLD_OUT"
        : restoredQty < batch.quantityPurchased
          ? "PARTIALLY_SOLD"
          : "IN_STOCK";

    await tx.inventoryBatch.update({
      where: { id: batch.id },
      data: {
        quantityRemaining: restoredQty,
        status: nextStatus,
      },
    });

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "DELETE_SALE",
      entityType: "Sale",
      entityId: sale.id,
      details: {
        batchCode: batch.batchCode,
        restoredQuantity: sale.quantitySold,
      },
    });
  });
}

export async function createCapitalTransaction(
  admin: AuthenticatedUser,
  rawInput: unknown,
) {
  const input = createCapitalTransactionSchema.parse(rawInput);
  const date = toUtcStartOfDay(input.date);
  const amountPkr = roundCurrency(toDecimal(input.amountPkr));

  return prisma.$transaction(async (tx) => {
    const shareholder = await tx.shareholder.findUnique({
      where: { id: input.shareholderId },
    });
    if (!shareholder) throw new Error("Shareholder not found");

    const created = await tx.capitalTransaction.create({
      data: {
        date,
        shareholderId: input.shareholderId,
        type: input.type,
        amountPkr,
        purpose: input.purpose || null,
        remarks: input.remarks || null,
      },
    });

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "CREATE_CAPITAL_TRANSACTION",
      entityType: "CapitalTransaction",
      entityId: created.id,
      details: {
        shareholder: shareholder.name,
        type: created.type,
        amountPkr: created.amountPkr.toString(),
      },
    });

    return created;
  });
}

export async function createShareholder(
  admin: AuthenticatedUser,
  rawInput: unknown,
) {
  const input = createShareholderSchema.parse(rawInput);
  const joinedDate = toUtcStartOfDay(input.joinedDate);

  if (input.createUserAccount && (!input.email || !input.password)) {
    throw new Error("Email and password are required when creating a login account");
  }

  return prisma.$transaction(async (tx) => {
    const shareholder = await tx.shareholder.create({
      data: {
        name: input.name,
        isOwner: false,
        status: "ACTIVE",
        joinedDate,
        notes: input.notes || null,
      },
    });

    if (input.createUserAccount && input.email && input.password) {
      const passwordHash = await bcrypt.hash(input.password, 12);
      await tx.user.create({
        data: {
          name: input.name,
          email: input.email.trim().toLowerCase(),
          passwordHash,
          role: UserRole.INVESTOR,
          shareholderId: shareholder.id,
        },
      });
    }

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "CREATE_SHAREHOLDER",
      entityType: "Shareholder",
      entityId: shareholder.id,
      details: {
        name: shareholder.name,
        hasUserAccount: input.createUserAccount,
      },
    });

    return shareholder;
  });
}

/**
 * Inserts a new time-bound EquitySnapshot effective from `effectiveFrom` (UTC start of day)
 * without altering historical snapshots prior to `effectiveFrom` or recalculating past sales.
 */
export async function createEquitySnapshot(
  admin: AuthenticatedUser,
  rawInput: unknown,
) {
  const input = createEquitySnapshotSchema.parse(rawInput);
  const effectiveFrom = toUtcStartOfDay(input.effectiveFrom);

  return prisma.$transaction(async (tx) => {
    const currentOpen = await tx.equitySnapshot.findFirst({
      where: { effectiveTo: null },
      orderBy: { effectiveFrom: "desc" },
    });

    if (currentOpen) {
      if (effectiveFrom <= currentOpen.effectiveFrom) {
        throw new Error(
          `New equity snapshot date (${effectiveFrom.toISOString().slice(0, 10)}) must be after the current active snapshot date (${currentOpen.effectiveFrom.toISOString().slice(0, 10)})`,
        );
      }

      await tx.equitySnapshot.update({
        where: { id: currentOpen.id },
        data: { effectiveTo: effectiveFrom },
      });
    }

    const nonZeroAllocations = input.allocations.filter((a) =>
      toDecimal(a.percentage).gt(0),
    );

    const created = await tx.equitySnapshot.create({
      data: {
        effectiveFrom,
        effectiveTo: null,
        note: input.note || null,
        allocations: {
          create: nonZeroAllocations.map((a) => ({
            shareholderId: a.shareholderId,
            percentage: roundCurrency(toDecimal(a.percentage)),
          })),
        },
      },
      include: {
        allocations: { include: { shareholder: true } },
      },
    });

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "CREATE_EQUITY_SNAPSHOT",
      entityType: "EquitySnapshot",
      entityId: created.id,
      details: {
        effectiveFrom: effectiveFrom.toISOString(),
        allocations: created.allocations.map((a) => ({
          shareholder: a.shareholder.name,
          percentage: a.percentage.toString(),
        })),
      },
    });

    return created;
  });
}

export async function createIndirectExpense(
  admin: AuthenticatedUser,
  rawInput: unknown,
) {
  const input = createIndirectExpenseSchema.parse(rawInput);
  const date = toUtcStartOfDay(input.date);
  const yearTwoDigits = String(date.getUTCFullYear()).slice(-2);
  const amountPkr = roundCurrency(toDecimal(input.amountPkr));

  return prisma.$transaction(async (tx) => {
    const existing = await tx.indirectExpense.findMany({
      select: { expenseCode: true },
    });
    const expenseCode = formatNextExpenseCode(
      existing.map((e) => e.expenseCode),
      yearTwoDigits,
    );

    const expense = await tx.indirectExpense.create({
      data: {
        expenseCode,
        date,
        title: input.title,
        category: input.category,
        amountPkr,
        paymentMethod: input.paymentMethod,
        deductFromProfit: input.deductFromProfit,
        notes: input.notes || null,
      },
    });

    await generateIndirectExpenseAllocations(
      tx,
      expense.id,
      date,
      amountPkr,
      input.deductFromProfit,
    );

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "CREATE_INDIRECT_EXPENSE",
      entityType: "IndirectExpense",
      entityId: expense.id,
      details: {
        expenseCode: expense.expenseCode,
        title: expense.title,
        category: expense.category,
        amountPkr: expense.amountPkr.toString(),
        deductFromProfit: expense.deductFromProfit,
      },
    });

    return expense;
  });
}

export async function updateIndirectExpense(
  admin: AuthenticatedUser,
  rawInput: unknown,
) {
  const input = updateIndirectExpenseSchema.parse(rawInput);
  const date = toUtcStartOfDay(input.date);
  const amountPkr = roundCurrency(toDecimal(input.amountPkr));

  return prisma.$transaction(async (tx) => {
    const existing = await tx.indirectExpense.findUnique({
      where: { id: input.expenseId },
    });
    if (!existing) throw new Error("Indirect expense not found");

    const updated = await tx.indirectExpense.update({
      where: { id: input.expenseId },
      data: {
        date,
        title: input.title,
        category: input.category,
        amountPkr,
        paymentMethod: input.paymentMethod,
        deductFromProfit: input.deductFromProfit,
        notes: input.notes || null,
      },
    });

    await tx.indirectExpenseAllocation.deleteMany({
      where: { expenseId: updated.id },
    });

    await generateIndirectExpenseAllocations(
      tx,
      updated.id,
      date,
      amountPkr,
      input.deductFromProfit,
    );

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "UPDATE_INDIRECT_EXPENSE",
      entityType: "IndirectExpense",
      entityId: updated.id,
      details: {
        expenseCode: updated.expenseCode,
        title: updated.title,
        amountPkr: updated.amountPkr.toString(),
        deductFromProfit: updated.deductFromProfit,
      },
    });

    return updated;
  });
}

export async function toggleIndirectExpenseDeductible(
  admin: AuthenticatedUser,
  expenseId: string,
) {
  return prisma.$transaction(async (tx) => {
    const expense = await tx.indirectExpense.findUnique({
      where: { id: expenseId },
    });
    if (!expense) throw new Error("Indirect expense not found");

    const nextDeduct = !expense.deductFromProfit;
    const updated = await tx.indirectExpense.update({
      where: { id: expenseId },
      data: { deductFromProfit: nextDeduct },
    });

    await tx.indirectExpenseAllocation.deleteMany({
      where: { expenseId: updated.id },
    });

    await generateIndirectExpenseAllocations(
      tx,
      updated.id,
      updated.date,
      updated.amountPkr,
      nextDeduct,
    );

    await recordAuditLog(tx, {
      userId: admin.id,
      action: "TOGGLE_INDIRECT_EXPENSE_DEDUCTIBLE",
      entityType: "IndirectExpense",
      entityId: updated.id,
      details: {
        expenseCode: updated.expenseCode,
        deductFromProfit: updated.deductFromProfit,
      },
    });

    return updated;
  });
}

export async function deleteIndirectExpense(
  admin: AuthenticatedUser,
  expenseId: string,
) {
  return prisma.$transaction(async (tx) => {
    const expense = await tx.indirectExpense.findUnique({
      where: { id: expenseId },
    });
    if (!expense) throw new Error("Indirect expense not found");

    await tx.indirectExpense.delete({ where: { id: expenseId } });
    await recordAuditLog(tx, {
      userId: admin.id,
      action: "DELETE_INDIRECT_EXPENSE",
      entityType: "IndirectExpense",
      entityId: expenseId,
      details: {
        expenseCode: expense.expenseCode,
        title: expense.title,
        amountPkr: expense.amountPkr.toString(),
      },
    });
  });
}
