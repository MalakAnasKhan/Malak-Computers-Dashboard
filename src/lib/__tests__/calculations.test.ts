import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import {
  allocateIndirectExpenseAcrossShareholders,
  allocateProfitAcrossShareholders,
  computeBatchCosts,
  computeSaleFinancials,
  derivePaymentStatus,
  formatNextBatchCode,
  formatNextExpenseCode,
  getMarginTier,
  maskPhoneNumber,
  validateEquityTotal,
} from "../calculations";
import { createEquitySnapshotSchema } from "../validations";

describe("Financial & Inventory Calculations (Prisma.Decimal)", () => {
  it("computes CNY-to-PKR batch cost and unit landed cost accurately", () => {
    const result = computeBatchCosts({
      quantityPurchased: 10,
      unitPriceCny: "78.00",
      exchangeRate: "38.7500",
      chinaDeliveryPkr: "650",
      internationalDeliveryPkr: "3400",
      pakistanDeliveryPkr: "900",
      otherExpensePkr: "350",
    });

    assert.equal(result.basePricePkr.toString(), "30225");
    assert.equal(result.totalBatchCostPkr.toString(), "35525");
    assert.equal(result.unitLandedCostPkr.toString(), "3552.5");
  });

  it("calculates COGS strictly for sold units so unsold stock is never counted as loss", () => {
    const batch = computeBatchCosts({
      quantityPurchased: 10,
      basePricePkr: "30000",
      pakistanDeliveryPkr: "1000",
    });
    assert.equal(batch.unitLandedCostPkr.toString(), "3100");

    // Sell 2 of 10 units -> COGS = 2 * 3100 = 6200, NOT 31000!
    const sale = computeSaleFinancials({
      unitLandedCostPkr: batch.unitLandedCostPkr,
      quantitySold: 2,
      sellingPriceTotalPkr: "8800",
      customerDeliveryPkr: "400",
    });

    assert.equal(sale.cogsPkr.toString(), "6200");
    assert.equal(sale.netProfitPkr.toString(), "2200");
    assert.equal(sale.profitMarginPercent.toString(), "25");
  });

  it("allocates net profit across shareholders with zero rounding drift", () => {
    // 100.01 split 12% / 4% / 5% / 79% -> rounding remainder goes to owner
    const allocations = allocateProfitAcrossShareholders("100.01", [
      { shareholderId: "tour", percentage: "12.00", isOwner: false },
      { shareholderId: "zahid", percentage: "4.00", isOwner: false },
      { shareholderId: "kamil", percentage: "5.00", isOwner: false },
      { shareholderId: "owner", percentage: "79.00", isOwner: true },
    ]);

    const sum = allocations.reduce(
      (acc, r) => acc.plus(r.profitAmountPkr),
      new Prisma.Decimal(0),
    );
    assert.equal(sum.toFixed(2), "100.01");
  });

  it("validates equity totals must equal exactly 100.00%", () => {
    assert.equal(
      validateEquityTotal([
        { percentage: "12.00" },
        { percentage: "4.00" },
        { percentage: "5.00" },
        { percentage: "79.00" },
      ]),
      true,
    );
    assert.equal(
      validateEquityTotal([{ percentage: "50.00" }, { percentage: "49.99" }]),
      false,
    );

    const badSnapshot = createEquitySnapshotSchema.safeParse({
      effectiveFrom: "2026-12-01",
      allocations: [
        { shareholderId: "a", percentage: "20" },
        { shareholderId: "b", percentage: "79" },
      ],
    });
    assert.equal(badSnapshot.success, false);
  });

  it("increments batch and expense codes sequentially", () => {
    assert.equal(
      formatNextBatchCode(["MC-26-001", "MC-26-044", "MC-26-019"], "26"),
      "MC-26-045",
    );
    assert.equal(formatNextBatchCode([], "26"), "MC-26-001");

    assert.equal(
      formatNextExpenseCode(["EXP-26-001", "EXP-26-008"], "26"),
      "EXP-26-009",
    );
    assert.equal(formatNextExpenseCode([], "26"), "EXP-26-001");
  });

  it("allocates indirect expense deductions across active shareholders with zero rounding drift", () => {
    const deducted = allocateIndirectExpenseAcrossShareholders("100.01", true, [
      { shareholderId: "tour", percentage: "12.00", isOwner: false },
      { shareholderId: "zahid", percentage: "4.00", isOwner: false },
      { shareholderId: "kamil", percentage: "5.00", isOwner: false },
      { shareholderId: "owner", percentage: "79.00", isOwner: true },
    ]);

    const deductedSum = deducted.reduce(
      (acc, r) => acc.plus(r.deductedAmountPkr),
      new Prisma.Decimal(0),
    );
    assert.equal(deductedSum.toFixed(2), "100.01");

    const nonDeducted = allocateIndirectExpenseAcrossShareholders(
      "11000.00",
      false,
      [
        { shareholderId: "tour", percentage: "12.00", isOwner: false },
        { shareholderId: "owner", percentage: "88.00", isOwner: true },
      ],
    );
    for (const row of nonDeducted) {
      assert.equal(row.deductedAmountPkr.toFixed(2), "0.00");
    }
  });

  it("derives payment statuses, margin tiers, and phone masking", () => {
    assert.equal(derivePaymentStatus("10000", "10000"), "RECEIVED");
    assert.equal(derivePaymentStatus("10000", "4000"), "PARTIAL");
    assert.equal(derivePaymentStatus("10000", "0"), "PENDING");

    assert.equal(getMarginTier("9.99"), "low");
    assert.equal(getMarginTier("12.50"), "medium");
    assert.equal(getMarginTier("15.01"), "high");

    assert.equal(maskPhoneNumber("+92-300-5551021"), "•••• •••••••");
    assert.equal(maskPhoneNumber(null), null);
  });
});
