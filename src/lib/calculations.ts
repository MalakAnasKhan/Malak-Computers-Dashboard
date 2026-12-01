import { Prisma } from "@prisma/client";

export function toDecimal(
  value: Prisma.Decimal.Value | number | string | null | undefined,
): Prisma.Decimal {
  if (value === null || value === undefined || value === "") {
    return new Prisma.Decimal(0);
  }
  return new Prisma.Decimal(value);
}

export function roundCurrency(value: Prisma.Decimal): Prisma.Decimal {
  return value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export interface BatchCostInput {
  quantityPurchased: number;
  unitPriceCny?: Prisma.Decimal.Value | null;
  exchangeRate?: Prisma.Decimal.Value | null;
  basePricePkr?: Prisma.Decimal.Value | null;
  chinaDeliveryPkr?: Prisma.Decimal.Value | null;
  internationalDeliveryPkr?: Prisma.Decimal.Value | null;
  pakistanDeliveryPkr?: Prisma.Decimal.Value | null;
  otherExpensePkr?: Prisma.Decimal.Value | null;
}

export interface BatchCostResult {
  basePricePkr: Prisma.Decimal;
  chinaDeliveryPkr: Prisma.Decimal;
  internationalDeliveryPkr: Prisma.Decimal;
  pakistanDeliveryPkr: Prisma.Decimal;
  otherExpensePkr: Prisma.Decimal;
  totalBatchCostPkr: Prisma.Decimal;
  unitLandedCostPkr: Prisma.Decimal;
}

export function computeBatchCosts(input: BatchCostInput): BatchCostResult {
  if (!Number.isInteger(input.quantityPurchased) || input.quantityPurchased <= 0) {
    throw new Error("quantityPurchased must be a positive integer");
  }

  const unitCny = input.unitPriceCny != null ? toDecimal(input.unitPriceCny) : null;
  const rate = input.exchangeRate != null ? toDecimal(input.exchangeRate) : null;

  let basePricePkr: Prisma.Decimal;
  if (
    (input.basePricePkr === null ||
      input.basePricePkr === undefined ||
      toDecimal(input.basePricePkr).isZero()) &&
    unitCny &&
    rate &&
    unitCny.gt(0) &&
    rate.gt(0)
  ) {
    basePricePkr = roundCurrency(unitCny.mul(rate).mul(input.quantityPurchased));
  } else {
    basePricePkr = roundCurrency(toDecimal(input.basePricePkr));
  }

  const chinaDeliveryPkr = roundCurrency(toDecimal(input.chinaDeliveryPkr));
  const internationalDeliveryPkr = roundCurrency(
    toDecimal(input.internationalDeliveryPkr),
  );
  const pakistanDeliveryPkr = roundCurrency(toDecimal(input.pakistanDeliveryPkr));
  const otherExpensePkr = roundCurrency(toDecimal(input.otherExpensePkr));

  const totalBatchCostPkr = roundCurrency(
    basePricePkr
      .plus(chinaDeliveryPkr)
      .plus(internationalDeliveryPkr)
      .plus(pakistanDeliveryPkr)
      .plus(otherExpensePkr),
  );

  const unitLandedCostPkr = roundCurrency(
    totalBatchCostPkr.div(input.quantityPurchased),
  );

  return {
    basePricePkr,
    chinaDeliveryPkr,
    internationalDeliveryPkr,
    pakistanDeliveryPkr,
    otherExpensePkr,
    totalBatchCostPkr,
    unitLandedCostPkr,
  };
}

export interface SaleFinancialInput {
  unitLandedCostPkr: Prisma.Decimal.Value;
  quantitySold: number;
  sellingPriceTotalPkr: Prisma.Decimal.Value;
  customerDeliveryPkr?: Prisma.Decimal.Value | null;
  cogsOverridePkr?: Prisma.Decimal.Value | null;
}

export interface SaleFinancialResult {
  cogsPkr: Prisma.Decimal;
  sellingPriceTotalPkr: Prisma.Decimal;
  customerDeliveryPkr: Prisma.Decimal;
  netProfitPkr: Prisma.Decimal;
  profitMarginPercent: Prisma.Decimal;
}

export function computeSaleFinancials(
  input: SaleFinancialInput,
): SaleFinancialResult {
  if (!Number.isInteger(input.quantitySold) || input.quantitySold < 0) {
    throw new Error("quantitySold must be a non-negative integer");
  }

  const unitCost = toDecimal(input.unitLandedCostPkr);
  const sellingPriceTotalPkr = roundCurrency(toDecimal(input.sellingPriceTotalPkr));
  const customerDeliveryPkr = roundCurrency(toDecimal(input.customerDeliveryPkr));

  const cogsPkr =
    input.cogsOverridePkr !== null && input.cogsOverridePkr !== undefined
      ? roundCurrency(toDecimal(input.cogsOverridePkr))
      : roundCurrency(unitCost.mul(input.quantitySold));

  const netProfitPkr = roundCurrency(
    sellingPriceTotalPkr.minus(cogsPkr).minus(customerDeliveryPkr),
  );

  const profitMarginPercent = sellingPriceTotalPkr.gt(0)
    ? netProfitPkr
        .div(sellingPriceTotalPkr)
        .mul(100)
        .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
    : new Prisma.Decimal(0);

  return {
    cogsPkr,
    sellingPriceTotalPkr,
    customerDeliveryPkr,
    netProfitPkr,
    profitMarginPercent,
  };
}

export interface EquityShareInput {
  shareholderId: string;
  percentage: Prisma.Decimal.Value;
  isOwner?: boolean;
}

export interface AllocatedProfitRow {
  shareholderId: string;
  equityPercent: Prisma.Decimal;
  profitAmountPkr: Prisma.Decimal;
}

export function validateEquityTotal(
  allocations: Array<{ percentage: Prisma.Decimal.Value }>,
): boolean {
  const sum = allocations.reduce(
    (acc, item) => acc.plus(roundCurrency(toDecimal(item.percentage))),
    new Prisma.Decimal(0),
  );
  return sum.equals(new Prisma.Decimal("100.00"));
}

export function allocateProfitAcrossShareholders(
  netProfitPkr: Prisma.Decimal.Value,
  allocations: EquityShareInput[],
): AllocatedProfitRow[] {
  if (allocations.length === 0) {
    throw new Error("At least one equity allocation is required");
  }
  if (!validateEquityTotal(allocations)) {
    throw new Error("Equity allocations must sum to exactly 100.00%");
  }

  const totalProfit = roundCurrency(toDecimal(netProfitPkr));
  const rows: AllocatedProfitRow[] = allocations.map((item) => {
    const pct = roundCurrency(toDecimal(item.percentage));
    const profitAmountPkr = roundCurrency(totalProfit.mul(pct).div(100));
    return {
      shareholderId: item.shareholderId,
      equityPercent: pct,
      profitAmountPkr,
    };
  });

  const allocatedSum = rows.reduce(
    (acc, row) => acc.plus(row.profitAmountPkr),
    new Prisma.Decimal(0),
  );
  const remainder = roundCurrency(totalProfit.minus(allocatedSum));

  if (!remainder.isZero()) {
    let targetIndex = allocations.findIndex((a) => a.isOwner);
    if (targetIndex === -1) {
      targetIndex = rows.reduce(
        (bestIdx, row, idx, arr) =>
          row.equityPercent.gt(arr[bestIdx].equityPercent) ? idx : bestIdx,
        0,
      );
    }
    rows[targetIndex] = {
      ...rows[targetIndex],
      profitAmountPkr: roundCurrency(
        rows[targetIndex].profitAmountPkr.plus(remainder),
      ),
    };
  }

  return rows;
}

export interface AllocatedExpenseRow {
  shareholderId: string;
  percentage: Prisma.Decimal;
  deductedAmountPkr: Prisma.Decimal;
}

export function allocateIndirectExpenseAcrossShareholders(
  amountPkr: Prisma.Decimal.Value,
  deductFromProfit: boolean,
  allocations: EquityShareInput[],
): AllocatedExpenseRow[] {
  if (!deductFromProfit) {
    return allocations.map((item) => ({
      shareholderId: item.shareholderId,
      percentage: roundCurrency(toDecimal(item.percentage)),
      deductedAmountPkr: new Prisma.Decimal("0.00"),
    }));
  }

  return allocateProfitAcrossShareholders(amountPkr, allocations).map((row) => ({
    shareholderId: row.shareholderId,
    percentage: row.equityPercent,
    deductedAmountPkr: row.profitAmountPkr,
  }));
}

export function derivePaymentStatus(
  sellingPriceTotalPkr: Prisma.Decimal.Value,
  amountReceivedPkr: Prisma.Decimal.Value,
): "RECEIVED" | "PARTIAL" | "PENDING" {
  const total = roundCurrency(toDecimal(sellingPriceTotalPkr));
  const received = roundCurrency(toDecimal(amountReceivedPkr));
  if (received.gte(total) && total.gt(0)) {
    return "RECEIVED";
  }
  if (received.gt(0)) {
    return "PARTIAL";
  }
  return "PENDING";
}

export function formatNextSequentialCode(
  existingCodes: string[],
  prefix: string,
  yearTwoDigits = "26",
): string {
  const pattern = new RegExp(`^${prefix}-${yearTwoDigits}-(\\d+)$`, "i");
  let maxSeq = 0;
  for (const code of existingCodes) {
    const match = pattern.exec(code.trim());
    if (match) {
      const seq = Number.parseInt(match[1], 10);
      if (seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}-${yearTwoDigits}-${String(maxSeq + 1).padStart(3, "0")}`;
}

export function formatNextBatchCode(
  existingCodes: string[],
  yearTwoDigits = "26",
): string {
  return formatNextSequentialCode(existingCodes, "MC", yearTwoDigits);
}

export function formatNextExpenseCode(
  existingCodes: string[],
  yearTwoDigits = "26",
): string {
  return formatNextSequentialCode(existingCodes, "EXP", yearTwoDigits);
}

export function formatPkr(
  value: Prisma.Decimal.Value | number | string | null | undefined,
  options?: { compact?: boolean; decimals?: number },
): string {
  const num = Number(toDecimal(value).toString());
  if (options?.compact && Math.abs(num) >= 1_000_000) {
    return `PKR ${(num / 1_000_000).toFixed(2)}M`;
  }
  const decimals = options?.decimals ?? 0;
  return `PKR ${new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num)}`;
}

export function formatPercent(
  value: Prisma.Decimal.Value | number | string | null | undefined,
): string {
  const num = Number(toDecimal(value).toString());
  return `${num.toFixed(2)}%`;
}

export function getMarginTier(
  marginPercent: Prisma.Decimal.Value | number | string,
): "low" | "medium" | "high" {
  const num = Number(toDecimal(marginPercent).toString());
  if (num < 10) return "low";
  if (num <= 15) return "medium";
  return "high";
}

export function maskPhoneNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  return "•••• •••••••";
}

export function toUtcStartOfDay(dateInput: Date | string): Date {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0),
  );
}
