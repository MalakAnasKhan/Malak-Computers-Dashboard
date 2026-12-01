import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/rbac";
import { handleApiError } from "@/lib/api-utils";
import { recordAuditLog } from "@/lib/audit";
import {
  BATCH_STATUS_LABELS,
  CAPITAL_TX_LABELS,
  CATEGORY_LABELS,
  INDIRECT_EXPENSE_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";
import { getExecutiveDashboardData, getShareholdersPortalData } from "@/lib/queries";

const PKR_NUM_FMT = '"PKR "#,##0.00';
const CNY_NUM_FMT = '"¥"#,##0.00';
const PCT_NUM_FMT = '0.00"%"';

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" },
  };
  row.alignment = { vertical: "middle", horizontal: "left" };
  row.height = 24;
}

function autoSizeSheetColumns(sheet: ExcelJS.Worksheet) {
  sheet.columns?.forEach((column) => {
    let maxLen = 12;
    column.eachCell?.({ includeEmpty: true }, (cell) => {
      const val = cell.value;
      const text =
        val == null
          ? ""
          : typeof val === "object" && "result" in val
            ? String(val.result ?? "")
            : String(val);
      maxLen = Math.max(maxLen, Math.min(text.length + 4, 46));
    });
    column.width = maxLen;
  });
}

export async function GET() {
  try {
    const admin = await requireAdmin();
    const todayStr = new Date().toISOString().slice(0, 10);

    const [
      execData,
      portalData,
      shareholders,
      batches,
      sales,
      indirectExpenses,
      capitalTxs,
      snapshots,
      auditLogs,
    ] = await Promise.all([
      getExecutiveDashboardData(admin),
      getShareholdersPortalData(admin),
      prisma.shareholder.findMany({
        orderBy: [{ isOwner: "desc" }, { joinedDate: "asc" }],
      }),
      prisma.inventoryBatch.findMany({
        orderBy: [{ batchCode: "asc" }],
      }),
      prisma.sale.findMany({
        include: {
          inventoryBatch: true,
          profitAllocations: true,
        },
        orderBy: [{ saleDate: "asc" }, { createdAt: "asc" }],
      }),
      prisma.indirectExpense.findMany({
        include: { allocations: true },
        orderBy: [{ date: "asc" }, { expenseCode: "asc" }],
      }),
      prisma.capitalTransaction.findMany({
        include: { shareholder: true },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      }),
      prisma.equitySnapshot.findMany({
        include: { allocations: true },
        orderBy: [{ effectiveFrom: "asc" }],
      }),
      prisma.auditLog.findMany({
        include: { user: { select: { name: true, email: true } } },
        orderBy: [{ createdAt: "desc" }],
      }),
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Malak Computers Dashboard";
    workbook.created = new Date();

    // 1. Executive Summary
    const summarySheet = workbook.addWorksheet("Executive Summary", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    summarySheet.addRow(["Malak Computers — Financial Summary", `Exported ${todayStr}`]);
    styleHeaderRow(summarySheet.getRow(1));

    const kpiRows: Array<[string, number, string]> = [
      ["Total Capital Invested", execData.kpis.totalCapitalInvested, PKR_NUM_FMT],
      ["Active Inventory Value (In-Stock + In-Transit)", execData.kpis.activeInventoryValue, PKR_NUM_FMT],
      ["Total Realized Revenue", execData.kpis.totalRevenue, PKR_NUM_FMT],
      ["Total COGS", execData.kpis.totalCogs, PKR_NUM_FMT],
      ["Customer Delivery Deductions", execData.kpis.totalDelivery, PKR_NUM_FMT],
      ["Gross Item Profit (Before Indirect Overhead)", execData.kpis.grossItemProfit, PKR_NUM_FMT],
      ["Total Indirect Expenses (Deductible)", execData.kpis.totalIndirectExpenses, PKR_NUM_FMT],
      ["True Net Profit (After Indirect Expenses)", execData.kpis.trueNetProfit, PKR_NUM_FMT],
      ["Overall Gross Margin %", execData.kpis.overallMarginPercent, PCT_NUM_FMT],
      ["True Net Margin %", execData.kpis.trueNetMarginPercent, PCT_NUM_FMT],
      ["Total Cash Collected", execData.kpis.cashCollected, PKR_NUM_FMT],
      ["Receivables Pending", execData.kpis.receivablesPending, PKR_NUM_FMT],
    ];
    for (const [label, val, fmt] of kpiRows) {
      const r = summarySheet.addRow([label, val]);
      r.getCell(1).font = { bold: true };
      r.getCell(2).numFmt = fmt;
    }

    summarySheet.addRow([]);
    const invHeader = summarySheet.addRow([
      "Shareholder",
      "Status",
      "Current Equity %",
      "Invested Capital",
      "Gross Profit Share",
      "Indirect Expenses Deducted",
      "Net Profit Share",
      "Total Withdrawn",
      "Legacy Net Adj.",
      "Available Withdrawable Balance",
    ]);
    styleHeaderRow(invHeader);

    for (const sh of portalData.summaries) {
      const r = summarySheet.addRow([
        sh.name,
        sh.status,
        sh.currentEquityPercent,
        sh.investedCapitalPkr,
        sh.grossEarnedProfitPkr,
        sh.indirectExpensesDeductedPkr,
        sh.earnedProfitPkr,
        sh.withdrawnPkr,
        sh.netLegacyBalancePkr ?? 0,
        sh.availableBalancePkr,
      ]);
      r.getCell(3).numFmt = PCT_NUM_FMT;
      for (const colIdx of [4, 5, 6, 7, 8, 9, 10]) {
        r.getCell(colIdx).numFmt = PKR_NUM_FMT;
      }
    }
    autoSizeSheetColumns(summarySheet);

    // 2. Direct Expenses (Inventory)
    const invSheet = workbook.addWorksheet("Direct Expenses (Inventory)", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    styleHeaderRow(
      invSheet.addRow([
        "Batch Code",
        "Purchase Date",
        "Arrived Date",
        "Supplier",
        "Product Name",
        "Category",
        "Qty Purchased",
        "Qty Remaining",
        "Unit Price (CNY)",
        "Exchange Rate",
        "Base Price (PKR)",
        "China Delivery",
        "Int'l Delivery",
        "Pakistan Delivery",
        "Other Expense",
        "Total Batch Cost",
        "Unit Landed Cost",
        "Status",
        "Remarks",
      ]),
    );
    for (const b of batches) {
      const r = invSheet.addRow([
        b.batchCode,
        b.purchaseDate.toISOString().slice(0, 10),
        b.arrivedAt ? b.arrivedAt.toISOString().slice(0, 10) : "",
        b.supplier,
        b.productName,
        CATEGORY_LABELS[b.category],
        b.quantityPurchased,
        b.quantityRemaining,
        b.unitPriceCny ? Number(b.unitPriceCny) : null,
        b.exchangeRate ? Number(b.exchangeRate) : null,
        Number(b.basePricePkr),
        Number(b.chinaDeliveryPkr),
        Number(b.internationalDeliveryPkr),
        Number(b.pakistanDeliveryPkr),
        Number(b.otherExpensePkr),
        Number(b.totalBatchCostPkr),
        Number(b.unitLandedCostPkr),
        BATCH_STATUS_LABELS[b.status],
        b.remarks ?? "",
      ]);
      if (b.unitPriceCny) r.getCell(9).numFmt = CNY_NUM_FMT;
      if (b.exchangeRate) r.getCell(10).numFmt = "0.0000";
      for (const colIdx of [11, 12, 13, 14, 15, 16, 17]) {
        r.getCell(colIdx).numFmt = PKR_NUM_FMT;
      }
    }
    autoSizeSheetColumns(invSheet);

    // 3. Sales & Customers
    const salesSheet = workbook.addWorksheet("Sales & Customers", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    styleHeaderRow(
      salesSheet.addRow([
        "Sale Date",
        "Batch Code",
        "Product Sold",
        "Split Combo?",
        "Qty Sold",
        "Customer Name",
        "Shop Name",
        "Phone",
        "City",
        "Selling Price",
        "COGS",
        "Customer Delivery",
        "Net Profit",
        "Margin %",
        "Amount Received",
        "Payment Status",
        "Payment Method",
        ...shareholders.map((s) => `${s.name} Profit Share`),
        "Remarks",
      ]),
    );
    for (const s of sales) {
      const allocMap = new Map(
        s.profitAllocations.map((a) => [a.shareholderId, Number(a.profitAmountPkr)]),
      );
      const r = salesSheet.addRow([
        s.saleDate.toISOString().slice(0, 10),
        s.inventoryBatch.batchCode,
        s.itemDescriptionOverride || s.inventoryBatch.productName,
        s.isSplitComponent ? "Yes" : "No",
        s.quantitySold,
        s.customerName,
        s.shopName ?? "",
        s.customerPhone ?? "",
        s.customerCity ?? "",
        Number(s.sellingPriceTotalPkr),
        Number(s.cogsPkr),
        Number(s.customerDeliveryPkr),
        Number(s.netProfitPkr),
        Number(s.profitMarginPercent),
        Number(s.amountReceivedPkr),
        PAYMENT_STATUS_LABELS[s.paymentStatus],
        PAYMENT_METHOD_LABELS[s.paymentMethod],
        ...shareholders.map((sh) => allocMap.get(sh.id) ?? 0),
        s.remarks ?? "",
      ]);
      for (const colIdx of [10, 11, 12, 13, 15]) {
        r.getCell(colIdx).numFmt = PKR_NUM_FMT;
      }
      r.getCell(14).numFmt = PCT_NUM_FMT;
      for (let i = 0; i < shareholders.length; i++) {
        r.getCell(18 + i).numFmt = PKR_NUM_FMT;
      }
    }
    autoSizeSheetColumns(salesSheet);

    // 4. Indirect Expenses
    const expSheet = workbook.addWorksheet("Indirect Expenses", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    styleHeaderRow(
      expSheet.addRow([
        "Expense Code",
        "Date",
        "Title",
        "Category",
        "Amount (PKR)",
        "Payment Method",
        "Deducted from Profit?",
        ...shareholders.map((s) => `${s.name} Deducted`),
        "Notes",
      ]),
    );
    for (const exp of indirectExpenses) {
      const allocMap = new Map(
        exp.allocations.map((a) => [a.shareholderId, Number(a.deductedAmountPkr)]),
      );
      const r = expSheet.addRow([
        exp.expenseCode,
        exp.date.toISOString().slice(0, 10),
        exp.title,
        INDIRECT_EXPENSE_CATEGORY_LABELS[exp.category],
        Number(exp.amountPkr),
        PAYMENT_METHOD_LABELS[exp.paymentMethod],
        exp.deductFromProfit ? "Yes" : "No",
        ...shareholders.map((sh) => allocMap.get(sh.id) ?? 0),
        exp.notes ?? "",
      ]);
      r.getCell(5).numFmt = PKR_NUM_FMT;
      for (let i = 0; i < shareholders.length; i++) {
        r.getCell(8 + i).numFmt = PKR_NUM_FMT;
      }
    }
    autoSizeSheetColumns(expSheet);

    // 5. Investment & Withdrawals
    const capSheet = workbook.addWorksheet("Investment & Withdrawals", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    styleHeaderRow(
      capSheet.addRow([
        "Date",
        "Shareholder",
        "Type",
        "Amount (PKR)",
        "Purpose",
        "Remarks",
      ]),
    );
    for (const tx of capitalTxs) {
      const r = capSheet.addRow([
        tx.date.toISOString().slice(0, 10),
        tx.shareholder.name,
        CAPITAL_TX_LABELS[tx.type],
        Number(tx.amountPkr),
        tx.purpose ?? "",
        tx.remarks ?? "",
      ]);
      r.getCell(4).numFmt = PKR_NUM_FMT;
    }
    autoSizeSheetColumns(capSheet);

    // 6. Equity Cap Table History
    const eqSheet = workbook.addWorksheet("Equity Cap Table History", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    styleHeaderRow(
      eqSheet.addRow([
        "Effective From",
        "Effective To",
        "Note",
        ...shareholders.map((s) => `${s.name} (%)`),
      ]),
    );
    for (const snap of snapshots) {
      const allocMap = new Map(
        snap.allocations.map((a) => [a.shareholderId, Number(a.percentage)]),
      );
      const r = eqSheet.addRow([
        snap.effectiveFrom.toISOString().slice(0, 10),
        snap.effectiveTo ? snap.effectiveTo.toISOString().slice(0, 10) : "Active (Current)",
        snap.note ?? "",
        ...shareholders.map((sh) => allocMap.get(sh.id) ?? 0),
      ]);
      for (let i = 0; i < shareholders.length; i++) {
        r.getCell(4 + i).numFmt = PCT_NUM_FMT;
      }
    }
    autoSizeSheetColumns(eqSheet);

    // 7. Audit Logs
    const auditSheet = workbook.addWorksheet("Audit Logs", {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    styleHeaderRow(
      auditSheet.addRow([
        "Timestamp (UTC)",
        "Actor Name",
        "Actor Email",
        "Action",
        "Entity Type",
        "Entity ID",
        "Details JSON",
      ]),
    );
    for (const log of auditLogs) {
      auditSheet.addRow([
        log.createdAt.toISOString(),
        log.user?.name ?? "System",
        log.user?.email ?? "",
        log.action,
        log.entityType,
        log.entityId ?? "",
        log.details ? JSON.stringify(log.details) : "",
      ]);
    }
    autoSizeSheetColumns(auditSheet);

    await recordAuditLog(prisma, {
      userId: admin.id,
      action: "EXPORT_FULL_BACKUP",
      entityType: "System",
      details: {
        filename: `Malak-Computers-Backup-${todayStr}.xlsx`,
        sheets: 7,
      },
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Malak-Computers-Backup-${todayStr}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
