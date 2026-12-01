import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { AuthenticatedUser } from "./rbac";
import { maskPhoneNumber, toDecimal } from "./calculations";
import {
  CATEGORY_LABELS,
  INDIRECT_EXPENSE_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
} from "./constants";

export interface SerializedBatch {
  id: string;
  batchCode: string;
  purchaseDate: string;
  arrivedAt: string | null;
  supplier: string;
  productName: string;
  category: string;
  categoryLabel: string;
  quantityPurchased: number;
  quantityRemaining: number;
  unitPriceCny: string | null;
  exchangeRate: string | null;
  basePricePkr: string;
  chinaDeliveryPkr: string;
  internationalDeliveryPkr: string;
  pakistanDeliveryPkr: string;
  otherExpensePkr: string;
  totalBatchCostPkr: string;
  unitLandedCostPkr: string;
  status: string;
  remarks: string | null;
  daysInStock: number;
}

export async function getExecutiveDashboardData(user: AuthenticatedUser) {
  const [
    batches,
    sales,
    capitalTxs,
    indirectExpenses,
    saleAllocations,
    expenseAllocations,
    activeSnapshot,
  ] = await Promise.all([
    prisma.inventoryBatch.findMany(),
    prisma.sale.findMany({
      include: { inventoryBatch: true },
      orderBy: { saleDate: "asc" },
    }),
    prisma.capitalTransaction.findMany(),
    prisma.indirectExpense.findMany({
      orderBy: { date: "asc" },
    }),
    prisma.saleProfitAllocation.findMany({
      include: { shareholder: true },
    }),
    prisma.indirectExpenseAllocation.findMany({
      include: { shareholder: true },
    }),
    prisma.equitySnapshot.findFirst({
      where: { effectiveTo: null },
      orderBy: { effectiveFrom: "desc" },
      include: {
        allocations: { include: { shareholder: true } },
      },
    }),
  ]);

  let totalCapitalInvested = new Prisma.Decimal(0);
  let totalWithdrawnAll = new Prisma.Decimal(0);
  for (const tx of capitalTxs) {
    if (tx.type === "INVESTMENT") {
      totalCapitalInvested = totalCapitalInvested.plus(tx.amountPkr);
    } else if (tx.type === "WITHDRAWAL") {
      totalWithdrawnAll = totalWithdrawnAll.plus(tx.amountPkr);
    }
  }

  let inStockAssetValue = new Prisma.Decimal(0);
  let inTransitAssetValue = new Prisma.Decimal(0);
  let totalUnitsRemaining = 0;
  for (const b of batches) {
    if (b.quantityRemaining > 0) {
      totalUnitsRemaining += b.quantityRemaining;
      const val = b.unitLandedCostPkr.mul(b.quantityRemaining);
      if (b.status === "PURCHASED_IN_TRANSIT") {
        inTransitAssetValue = inTransitAssetValue.plus(val);
      } else {
        inStockAssetValue = inStockAssetValue.plus(val);
      }
    }
  }
  const activeInventoryValue = inStockAssetValue.plus(inTransitAssetValue);

  let totalRevenue = new Prisma.Decimal(0);
  let totalCogs = new Prisma.Decimal(0);
  let totalDelivery = new Prisma.Decimal(0);
  let grossItemProfit = new Prisma.Decimal(0);
  let cashCollected = new Prisma.Decimal(0);
  let receivablesPending = new Prisma.Decimal(0);
  let cashInHandCollected = new Prisma.Decimal(0);
  let bankAndDigitalCollected = new Prisma.Decimal(0);

  const monthlyMap = new Map<
    string,
    {
      month: string;
      revenue: number;
      cogs: number;
      grossProfit: number;
      indirectExpenses: number;
      netProfit: number;
    }
  >();

  const categoryMap = new Map<
    string,
    { category: string; revenue: number; cogs: number; netProfit: number; units: number }
  >();

  for (const s of sales) {
    totalRevenue = totalRevenue.plus(s.sellingPriceTotalPkr);
    totalCogs = totalCogs.plus(s.cogsPkr);
    totalDelivery = totalDelivery.plus(s.customerDeliveryPkr);
    grossItemProfit = grossItemProfit.plus(s.netProfitPkr);
    cashCollected = cashCollected.plus(s.amountReceivedPkr);

    const pending = s.sellingPriceTotalPkr.minus(s.amountReceivedPkr);
    if (pending.gt(0)) {
      receivablesPending = receivablesPending.plus(pending);
    }

    if (s.paymentMethod === "CASH_IN_HAND") {
      cashInHandCollected = cashInHandCollected.plus(s.amountReceivedPkr);
    } else {
      bankAndDigitalCollected = bankAndDigitalCollected.plus(s.amountReceivedPkr);
    }

    const monthKey = s.saleDate.toISOString().slice(0, 7); // YYYY-MM
    const existingMonth = monthlyMap.get(monthKey) ?? {
      month: monthKey,
      revenue: 0,
      cogs: 0,
      grossProfit: 0,
      indirectExpenses: 0,
      netProfit: 0,
    };
    existingMonth.revenue += Number(s.sellingPriceTotalPkr);
    existingMonth.cogs += Number(s.cogsPkr);
    existingMonth.grossProfit += Number(s.netProfitPkr);
    existingMonth.netProfit += Number(s.netProfitPkr);
    monthlyMap.set(monthKey, existingMonth);

    const catLabel = CATEGORY_LABELS[s.inventoryBatch.category];
    const existingCat = categoryMap.get(catLabel) ?? {
      category: catLabel,
      revenue: 0,
      cogs: 0,
      netProfit: 0,
      units: 0,
    };
    existingCat.revenue += Number(s.sellingPriceTotalPkr);
    existingCat.cogs += Number(s.cogsPkr);
    existingCat.netProfit += Number(s.netProfitPkr);
    existingCat.units += s.quantitySold > 0 ? s.quantitySold : 1;
    categoryMap.set(catLabel, existingCat);
  }

  let totalIndirectExpenses = new Prisma.Decimal(0);
  let nonDeductibleOverhead = new Prisma.Decimal(0);
  for (const exp of indirectExpenses) {
    if (exp.deductFromProfit) {
      totalIndirectExpenses = totalIndirectExpenses.plus(exp.amountPkr);
      const monthKey = exp.date.toISOString().slice(0, 7);
      const existingMonth = monthlyMap.get(monthKey) ?? {
        month: monthKey,
        revenue: 0,
        cogs: 0,
        grossProfit: 0,
        indirectExpenses: 0,
        netProfit: 0,
      };
      existingMonth.indirectExpenses += Number(exp.amountPkr);
      existingMonth.netProfit =
        existingMonth.grossProfit - existingMonth.indirectExpenses;
      monthlyMap.set(monthKey, existingMonth);
    } else {
      nonDeductibleOverhead = nonDeductibleOverhead.plus(exp.amountPkr);
    }
  }

  const trueNetProfit = grossItemProfit.minus(totalIndirectExpenses);

  const overallMarginPercent = totalRevenue.gt(0)
    ? grossItemProfit.div(totalRevenue).mul(100).toDecimalPlaces(2)
    : new Prisma.Decimal(0);

  const trueNetMarginPercent = totalRevenue.gt(0)
    ? trueNetProfit.div(totalRevenue).mul(100).toDecimalPlaces(2)
    : new Prisma.Decimal(0);

  // Net Profit distribution chart (Gross Sale Profit - Indirect Expense Deductions) — RBAC scoped
  const shareholderProfitMap = new Map<
    string,
    { name: string; profit: number }
  >();
  for (const alloc of saleAllocations) {
    const isOwn = user.shareholderId === alloc.shareholderId;
    const key =
      user.role === "ADMIN"
        ? alloc.shareholderId
        : isOwn
          ? alloc.shareholderId
          : "OTHER_PARTNERS";
    const label =
      user.role === "ADMIN"
        ? alloc.shareholder.name
        : isOwn
          ? `${alloc.shareholder.name} (You)`
          : "Other Shareholders Pool";

    const current = shareholderProfitMap.get(key) ?? { name: label, profit: 0 };
    current.profit += Number(alloc.profitAmountPkr);
    shareholderProfitMap.set(key, current);
  }
  for (const expAlloc of expenseAllocations) {
    const isOwn = user.shareholderId === expAlloc.shareholderId;
    const key =
      user.role === "ADMIN"
        ? expAlloc.shareholderId
        : isOwn
          ? expAlloc.shareholderId
          : "OTHER_PARTNERS";
    const label =
      user.role === "ADMIN"
        ? expAlloc.shareholder.name
        : isOwn
          ? `${expAlloc.shareholder.name} (You)`
          : "Other Shareholders Pool";

    const current = shareholderProfitMap.get(key) ?? { name: label, profit: 0 };
    current.profit -= Number(expAlloc.deductedAmountPkr);
    shareholderProfitMap.set(key, current);
  }

  const currentEquityLabel =
    user.role === "ADMIN"
      ? activeSnapshot?.allocations
          .map((a) => `${a.shareholder.name}: ${Number(a.percentage)}%`)
          .join(" • ") ?? ""
      : (() => {
          const own = activeSnapshot?.allocations.find(
            (a) => a.shareholderId === user.shareholderId,
          );
          return own ? `Your Current Equity: ${Number(own.percentage)}%` : "";
        })();

  return {
    kpis: {
      totalCapitalInvested: Number(totalCapitalInvested),
      totalWithdrawnAll: user.role === "ADMIN" ? Number(totalWithdrawnAll) : null,
      activeInventoryValue: Number(activeInventoryValue),
      inStockAssetValue: Number(inStockAssetValue),
      inTransitAssetValue: Number(inTransitAssetValue),
      totalUnitsRemaining,
      totalRevenue: Number(totalRevenue),
      totalCogs: Number(totalCogs),
      totalDelivery: Number(totalDelivery),
      grossItemProfit: Number(grossItemProfit),
      totalNetProfit: Number(grossItemProfit),
      totalIndirectExpenses: Number(totalIndirectExpenses),
      deductibleOverhead: Number(totalIndirectExpenses),
      nonDeductibleOverhead: Number(nonDeductibleOverhead),
      trueNetProfit: Number(trueNetProfit),
      adjustedNetProfit: Number(trueNetProfit),
      overallMarginPercent: Number(overallMarginPercent),
      trueNetMarginPercent: Number(trueNetMarginPercent),
      cashCollected: Number(cashCollected),
      cashInHandCollected: Number(cashInHandCollected),
      bankAndDigitalCollected: Number(bankAndDigitalCollected),
      receivablesPending: Number(receivablesPending),
      totalSalesCount: sales.length,
      totalBatchesCount: batches.length,
    },
    currentEquityLabel,
    monthlyTrend: Array.from(monthlyMap.values())
      .map((m) => ({
        ...m,
        revenue: Math.round(m.revenue * 100) / 100,
        cogs: Math.round(m.cogs * 100) / 100,
        grossProfit: Math.round(m.grossProfit * 100) / 100,
        indirectExpenses: Math.round(m.indirectExpenses * 100) / 100,
        netProfit: Math.round(m.netProfit * 100) / 100,
      }))
      .sort((a, b) => a.month.localeCompare(b.month)),
    profitDistribution: Array.from(shareholderProfitMap.values()).map((item) => ({
      name: item.name,
      value: Math.max(0, Math.round(item.profit * 100) / 100),
    })),
    categoryBreakdown: Array.from(categoryMap.values()).sort(
      (a, b) => b.netProfit - a.netProfit,
    ),
  };
}

export async function getInventoryBatches(): Promise<SerializedBatch[]> {
  const batches = await prisma.inventoryBatch.findMany({
    orderBy: [{ purchaseDate: "desc" }, { batchCode: "desc" }],
  });

  const nowMs = Date.now();
  return batches.map((b) => {
    const refDate = b.arrivedAt ?? b.purchaseDate;
    const daysInStock =
      b.status === "PURCHASED_IN_TRANSIT" || b.quantityRemaining === 0
        ? 0
        : Math.max(0, Math.floor((nowMs - refDate.getTime()) / 86_400_000));

    return {
      id: b.id,
      batchCode: b.batchCode,
      purchaseDate: b.purchaseDate.toISOString(),
      arrivedAt: b.arrivedAt ? b.arrivedAt.toISOString() : null,
      supplier: b.supplier,
      productName: b.productName,
      category: b.category,
      categoryLabel: CATEGORY_LABELS[b.category],
      quantityPurchased: b.quantityPurchased,
      quantityRemaining: b.quantityRemaining,
      unitPriceCny: b.unitPriceCny ? b.unitPriceCny.toString() : null,
      exchangeRate: b.exchangeRate ? b.exchangeRate.toString() : null,
      basePricePkr: b.basePricePkr.toString(),
      chinaDeliveryPkr: b.chinaDeliveryPkr.toString(),
      internationalDeliveryPkr: b.internationalDeliveryPkr.toString(),
      pakistanDeliveryPkr: b.pakistanDeliveryPkr.toString(),
      otherExpensePkr: b.otherExpensePkr.toString(),
      totalBatchCostPkr: b.totalBatchCostPkr.toString(),
      unitLandedCostPkr: b.unitLandedCostPkr.toString(),
      status: b.status,
      remarks: b.remarks,
      daysInStock,
    };
  });
}

export async function getSalesData(user: AuthenticatedUser) {
  const isAdmin = user.role === "ADMIN";
  const sales = await prisma.sale.findMany({
    include: {
      inventoryBatch: true,
      profitAllocations: {
        include: { shareholder: true },
      },
    },
    orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
  });

  const serializedSales = sales.map((s) => {
    const visibleAllocations = isAdmin
      ? s.profitAllocations
      : s.profitAllocations.filter((a) => a.shareholderId === user.shareholderId);

    return {
      id: s.id,
      saleDate: s.saleDate.toISOString(),
      inventoryBatchId: s.inventoryBatchId,
      batchCode: s.inventoryBatch.batchCode,
      productName: s.itemDescriptionOverride || s.inventoryBatch.productName,
      category: s.inventoryBatch.category,
      categoryLabel: CATEGORY_LABELS[s.inventoryBatch.category],
      isSplitComponent: s.isSplitComponent,
      quantitySold: s.quantitySold,
      cogsPkr: s.cogsPkr.toString(),
      sellingPriceTotalPkr: s.sellingPriceTotalPkr.toString(),
      customerDeliveryPkr: s.customerDeliveryPkr.toString(),
      netProfitPkr: s.netProfitPkr.toString(),
      profitMarginPercent: s.profitMarginPercent.toString(),
      amountReceivedPkr: s.amountReceivedPkr.toString(),
      balancePendingPkr: s.sellingPriceTotalPkr
        .minus(s.amountReceivedPkr)
        .toDecimalPlaces(2)
        .toString(),
      paymentStatus: s.paymentStatus,
      paymentMethod: s.paymentMethod,
      customerName: s.customerName,
      shopName: s.shopName,
      customerPhone: isAdmin ? s.customerPhone : maskPhoneNumber(s.customerPhone),
      customerCity: s.customerCity,
      remarks: isAdmin ? s.remarks : null,
      allocations: visibleAllocations.map((a) => ({
        shareholderId: a.shareholderId,
        shareholderName: a.shareholder.name,
        equityPercent: a.equityPercent.toString(),
        profitAmountPkr: a.profitAmountPkr.toString(),
      })),
    };
  });

  // Build Customer / Shop Directory with repeat buyer metrics
  const directoryMap = new Map<
    string,
    {
      key: string;
      displayName: string;
      shopName: string | null;
      customerName: string;
      city: string | null;
      phone: string | null;
      ordersCount: number;
      totalSpentPkr: number;
      pendingPkr: number;
      lastOrderDate: string;
    }
  >();

  for (const s of serializedSales) {
    const key = (s.shopName || s.customerName).toLowerCase().trim();
    const existing = directoryMap.get(key);
    const spent = Number(s.sellingPriceTotalPkr);
    const pending = Math.max(0, Number(s.balancePendingPkr));
    if (!existing) {
      directoryMap.set(key, {
        key,
        displayName: s.shopName ? `${s.shopName} (${s.customerName})` : s.customerName,
        shopName: s.shopName,
        customerName: s.customerName,
        city: s.customerCity,
        phone: s.customerPhone,
        ordersCount: 1,
        totalSpentPkr: spent,
        pendingPkr: pending,
        lastOrderDate: s.saleDate,
      });
    } else {
      existing.ordersCount += 1;
      existing.totalSpentPkr += spent;
      existing.pendingPkr += pending;
      if (s.saleDate > existing.lastOrderDate) {
        existing.lastOrderDate = s.saleDate;
      }
    }
  }

  return {
    sales: serializedSales,
    customerDirectory: Array.from(directoryMap.values()).sort(
      (a, b) => b.totalSpentPkr - a.totalSpentPkr,
    ),
  };
}

export async function getAnalyticsData() {
  const [sales, batches, indirectExpenses] = await Promise.all([
    prisma.sale.findMany({
      include: { inventoryBatch: true },
    }),
    prisma.inventoryBatch.findMany({
      orderBy: { purchaseDate: "asc" },
    }),
    prisma.indirectExpense.findMany({
      where: { deductFromProfit: true },
    }),
  ]);

  let grossItemProfit = new Prisma.Decimal(0);
  for (const s of sales) {
    grossItemProfit = grossItemProfit.plus(s.netProfitPkr);
  }
  let totalIndirectExpenses = new Prisma.Decimal(0);
  for (const e of indirectExpenses) {
    totalIndirectExpenses = totalIndirectExpenses.plus(e.amountPkr);
  }
  const trueNetProfit = grossItemProfit.minus(totalIndirectExpenses);

  const productStatsMap = new Map<
    string,
    {
      productName: string;
      categoryLabel: string;
      unitsSold: number;
      totalRevenue: number;
      totalCogs: number;
      totalNetProfit: number;
      salesCount: number;
    }
  >();

  for (const s of sales) {
    const name = s.itemDescriptionOverride || s.inventoryBatch.productName;
    const key = name.trim();
    const existing = productStatsMap.get(key) ?? {
      productName: key,
      categoryLabel: CATEGORY_LABELS[s.inventoryBatch.category],
      unitsSold: 0,
      totalRevenue: 0,
      totalCogs: 0,
      totalNetProfit: 0,
      salesCount: 0,
    };
    existing.unitsSold += s.quantitySold > 0 ? s.quantitySold : 1;
    existing.totalRevenue += Number(s.sellingPriceTotalPkr);
    existing.totalCogs += Number(s.cogsPkr);
    existing.totalNetProfit += Number(s.netProfitPkr);
    existing.salesCount += 1;
    productStatsMap.set(key, existing);
  }

  const products = Array.from(productStatsMap.values()).map((p) => ({
    ...p,
    marginPercent:
      p.totalRevenue > 0
        ? Math.round((p.totalNetProfit / p.totalRevenue) * 10000) / 100
        : 0,
  }));

  const bestSellingByUnits = [...products]
    .sort((a, b) => b.unitsSold - a.unitsSold || b.totalRevenue - a.totalRevenue)
    .slice(0, 10);

  const mostProfitable = [...products]
    .sort((a, b) => b.totalNetProfit - a.totalNetProfit)
    .slice(0, 10);

  const highestMargin = [...products]
    .sort((a, b) => b.marginPercent - a.marginPercent)
    .slice(0, 10);

  const nowMs = Date.now();
  const agingStock = batches
    .filter((b) => b.quantityRemaining > 0 && b.status !== "PURCHASED_IN_TRANSIT")
    .map((b) => {
      const refDate = b.arrivedAt ?? b.purchaseDate;
      const daysInStock = Math.max(
        0,
        Math.floor((nowMs - refDate.getTime()) / 86_400_000),
      );
      return {
        id: b.id,
        batchCode: b.batchCode,
        productName: b.productName,
        categoryLabel: CATEGORY_LABELS[b.category],
        supplier: b.supplier,
        quantityRemaining: b.quantityRemaining,
        unitLandedCostPkr: Number(b.unitLandedCostPkr),
        tiedUpCapitalPkr: Number(b.unitLandedCostPkr.mul(b.quantityRemaining)),
        daysInStock,
        arrivedOrPurchasedDate: refDate.toISOString(),
      };
    })
    .filter((b) => b.daysInStock > 30)
    .sort((a, b) => b.daysInStock - a.daysInStock);

  return {
    summary: {
      grossItemProfit: Number(grossItemProfit),
      totalIndirectExpenses: Number(totalIndirectExpenses),
      trueNetProfit: Number(trueNetProfit),
    },
    bestSellingByUnits,
    mostProfitable,
    highestMargin,
    agingStock,
  };
}

export async function getShareholdersPortalData(user: AuthenticatedUser) {
  const isAdmin = user.role === "ADMIN";
  const shareholderFilter = isAdmin
    ? undefined
    : { id: user.shareholderId ?? "__NO_SHAREHOLDER__" };

  const [
    shareholders,
    snapshots,
    transactions,
    profitAllocations,
    expenseAllocations,
    auditLogs,
  ] = await Promise.all([
    prisma.shareholder.findMany({
      where: shareholderFilter,
      orderBy: [{ isOwner: "desc" }, { joinedDate: "asc" }],
    }),
    prisma.equitySnapshot.findMany({
      orderBy: { effectiveFrom: "desc" },
      include: {
        allocations: {
          include: { shareholder: true },
        },
      },
    }),
    prisma.capitalTransaction.findMany({
      where: isAdmin
        ? undefined
        : { shareholderId: user.shareholderId ?? "__NO_SHAREHOLDER__" },
      include: { shareholder: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    }),
    prisma.saleProfitAllocation.findMany({
      where: isAdmin
        ? undefined
        : { shareholderId: user.shareholderId ?? "__NO_SHAREHOLDER__" },
    }),
    prisma.indirectExpenseAllocation.findMany({
      where: isAdmin
        ? undefined
        : { shareholderId: user.shareholderId ?? "__NO_SHAREHOLDER__" },
    }),
    isAdmin
      ? prisma.auditLog.findMany({
          include: { user: { select: { name: true, email: true } } },
          orderBy: { createdAt: "desc" },
          take: 25,
        })
      : Promise.resolve([]),
  ]);

  const currentSnapshot = snapshots.find((s) => s.effectiveTo === null) ?? snapshots[0];

  const summaries = shareholders.map((sh) => {
    let invested = new Prisma.Decimal(0);
    let withdrawn = new Prisma.Decimal(0);
    let legacyIn = new Prisma.Decimal(0);
    let legacyOut = new Prisma.Decimal(0);
    let legacyLoss = new Prisma.Decimal(0);

    for (const tx of transactions) {
      if (tx.shareholderId !== sh.id) continue;
      if (tx.type === "INVESTMENT") {
        invested = invested.plus(tx.amountPkr);
      } else if (tx.type === "WITHDRAWAL") {
        withdrawn = withdrawn.plus(tx.amountPkr);
      } else if (tx.type === "LEGACY_INVESTMENT") {
        legacyIn = legacyIn.plus(tx.amountPkr);
      } else if (tx.type === "LEGACY_WITHDRAWAL") {
        legacyOut = legacyOut.plus(tx.amountPkr);
      } else if (tx.type === "LEGACY_LOSS") {
        legacyLoss = legacyLoss.plus(tx.amountPkr);
      }
    }

    const netLegacyBalance = legacyIn.minus(legacyOut).minus(legacyLoss);

    let grossEarnedProfit = new Prisma.Decimal(0);
    for (const pa of profitAllocations) {
      if (pa.shareholderId === sh.id) {
        grossEarnedProfit = grossEarnedProfit.plus(pa.profitAmountPkr);
      }
    }

    let indirectExpenseDeducted = new Prisma.Decimal(0);
    for (const ea of expenseAllocations) {
      if (ea.shareholderId === sh.id) {
        indirectExpenseDeducted = indirectExpenseDeducted.plus(ea.deductedAmountPkr);
      }
    }

    const netEarnedProfit = grossEarnedProfit.minus(indirectExpenseDeducted);
    const availableBalance = netEarnedProfit
      .minus(withdrawn)
      .plus(netLegacyBalance);
    const currentAlloc = currentSnapshot?.allocations.find(
      (a) => a.shareholderId === sh.id,
    );

    return {
      id: sh.id,
      name: sh.name,
      isOwner: sh.isOwner,
      status: sh.status,
      joinedDate: sh.joinedDate.toISOString(),
      notes: sh.notes,
      currentEquityPercent: currentAlloc ? Number(currentAlloc.percentage) : 0,
      investedCapitalPkr: Number(invested),
      grossEarnedProfitPkr: Number(grossEarnedProfit),
      indirectExpensesDeductedPkr: Number(indirectExpenseDeducted),
      earnedProfitPkr: Number(netEarnedProfit),
      withdrawnPkr: Number(withdrawn),
      legacyLossPkr: Number(legacyLoss),
      netLegacyBalancePkr: Number(netLegacyBalance),
      availableBalancePkr: Number(availableBalance),
    };
  });

  // For Investors, filter equity snapshot allocations to ONLY their own historical %
  const serializedSnapshots = snapshots.map((snap) => ({
    id: snap.id,
    effectiveFrom: snap.effectiveFrom.toISOString(),
    effectiveTo: snap.effectiveTo ? snap.effectiveTo.toISOString() : null,
    note: snap.note,
    allocations: (isAdmin
      ? snap.allocations
      : snap.allocations.filter((a) => a.shareholderId === user.shareholderId)
    ).map((a) => ({
      shareholderId: a.shareholderId,
      shareholderName: a.shareholder.name,
      percentage: Number(a.percentage),
    })),
  }));

  const serializedTxs = transactions.map((tx) => ({
    id: tx.id,
    date: tx.date.toISOString(),
    shareholderId: tx.shareholderId,
    shareholderName: tx.shareholder.name,
    type: tx.type,
    amountPkr: Number(tx.amountPkr),
    purpose: tx.purpose,
    remarks: tx.remarks,
  }));

  const serializedAuditLogs = auditLogs.map((log) => ({
    id: log.id,
    createdAt: log.createdAt.toISOString(),
    actorName: log.user?.name ?? "System",
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    details: log.details,
  }));

  return {
    isAdmin,
    summaries,
    snapshots: serializedSnapshots,
    transactions: serializedTxs,
    auditLogs: serializedAuditLogs,
  };
}

export async function getIndirectExpensesData(user: AuthenticatedUser) {
  const isAdmin = user.role === "ADMIN";
  const expenses = await prisma.indirectExpense.findMany({
    include: {
      allocations: {
        include: { shareholder: true },
      },
    },
    orderBy: [{ date: "desc" }, { expenseCode: "desc" }],
  });

  const currentMonthKey = new Date().toISOString().slice(0, 7);
  let allTimeTotal = new Prisma.Decimal(0);
  let allTimeDeductibleTotal = new Prisma.Decimal(0);
  let nonDeductibleTotal = new Prisma.Decimal(0);
  let thisMonthTotal = new Prisma.Decimal(0);
  let ownerShareDeducted = new Prisma.Decimal(0);
  let investorShareDeducted = new Prisma.Decimal(0);
  let yourShareDeducted = new Prisma.Decimal(0);

  const categoryTotals = new Map<string, number>();

  const serializedExpenses = expenses.map((e) => {
    allTimeTotal = allTimeTotal.plus(e.amountPkr);
    if (e.deductFromProfit) {
      allTimeDeductibleTotal = allTimeDeductibleTotal.plus(e.amountPkr);
    } else {
      nonDeductibleTotal = nonDeductibleTotal.plus(e.amountPkr);
    }
    if (e.date.toISOString().slice(0, 7) === currentMonthKey) {
      thisMonthTotal = thisMonthTotal.plus(e.amountPkr);
    }

    const catLabel = INDIRECT_EXPENSE_CATEGORY_LABELS[e.category];
    categoryTotals.set(
      catLabel,
      (categoryTotals.get(catLabel) ?? 0) + Number(e.amountPkr),
    );

    for (const a of e.allocations) {
      if (a.shareholder.isOwner) {
        ownerShareDeducted = ownerShareDeducted.plus(a.deductedAmountPkr);
      } else {
        investorShareDeducted = investorShareDeducted.plus(a.deductedAmountPkr);
      }
      if (a.shareholderId === user.shareholderId) {
        yourShareDeducted = yourShareDeducted.plus(a.deductedAmountPkr);
      }
    }

    const visibleAllocations = (
      isAdmin
        ? e.allocations
        : e.allocations.filter((a) => a.shareholderId === user.shareholderId)
    ).map((a) => ({
      shareholderId: a.shareholderId,
      shareholderName: a.shareholder.name,
      isOwner: a.shareholder.isOwner,
      percentage: Number(a.percentage),
      deductedAmountPkr: Number(a.deductedAmountPkr),
    }));

    return {
      id: e.id,
      expenseCode: e.expenseCode,
      date: e.date.toISOString(),
      title: e.title,
      category: e.category,
      categoryLabel: catLabel,
      amountPkr: Number(e.amountPkr),
      paymentMethod: e.paymentMethod,
      paymentMethodLabel: PAYMENT_METHOD_LABELS[e.paymentMethod],
      deductFromProfit: e.deductFromProfit,
      notes: e.notes,
      allocations: visibleAllocations,
    };
  });

  let topCategoryLabel = "None";
  let topCategoryAmount = 0;
  for (const [label, amt] of categoryTotals.entries()) {
    if (amt > topCategoryAmount) {
      topCategoryLabel = label;
      topCategoryAmount = amt;
    }
  }

  return {
    isAdmin,
    expenses: serializedExpenses,
    kpis: {
      allTimeTotal: Number(allTimeTotal),
      allTimeDeductibleTotal: Number(allTimeDeductibleTotal),
      nonDeductibleTotal: Number(nonDeductibleTotal),
      thisMonthTotal: Number(thisMonthTotal),
      topCategoryLabel,
      topCategoryAmount,
      ownerShareDeducted: isAdmin ? Number(ownerShareDeducted) : null,
      investorShareDeducted: isAdmin ? Number(investorShareDeducted) : null,
      yourShareDeducted: Number(yourShareDeducted),
    },
  };
}

export async function getInStockBatchesForSaleModal() {
  const batches = await prisma.inventoryBatch.findMany({
    where: {
      quantityRemaining: { gt: 0 },
      status: { in: ["IN_STOCK", "PARTIALLY_SOLD"] },
    },
    orderBy: [{ batchCode: "desc" }],
  });

  return batches.map((b) => ({
    id: b.id,
    batchCode: b.batchCode,
    productName: b.productName,
    category: b.category,
    quantityRemaining: b.quantityRemaining,
    unitLandedCostPkr: Number(toDecimal(b.unitLandedCostPkr)),
  }));
}
