import { z } from "zod";
import { validateEquityTotal } from "./calculations";

const decimalStringSchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => v !== "" && !Number.isNaN(Number(v)), {
    message: "Must be a valid number",
  });

const nonNegativeDecimalSchema = decimalStringSchema.refine(
  (v) => Number(v) >= 0,
  { message: "Must be 0 or greater" },
);

const positiveDecimalSchema = decimalStringSchema.refine((v) => Number(v) > 0, {
  message: "Must be greater than 0",
});

export const ProductCategoryEnum = z.enum([
  "GRAPHIC_CARD",
  "MOTHERBOARD",
  "PROCESSOR",
  "COMBO",
  "RAM",
  "STORAGE",
  "COOLING",
  "PSU",
  "CASE",
  "ACCESSORIES_OTHER",
]);

export const BatchStatusEnum = z.enum([
  "PURCHASED_IN_TRANSIT",
  "IN_STOCK",
  "PARTIALLY_SOLD",
  "SOLD_OUT",
]);

export const PaymentMethodEnum = z.enum([
  "ONLINE_TRANSFER",
  "CASH_IN_HAND",
  "RAAST",
  "BANK_DEPOSIT",
]);

export const PaymentStatusEnum = z.enum(["RECEIVED", "PARTIAL", "PENDING"]);

export const CapitalTransactionTypeEnum = z.enum([
  "INVESTMENT",
  "WITHDRAWAL",
  "LEGACY_INVESTMENT",
  "LEGACY_WITHDRAWAL",
  "LEGACY_LOSS",
]);

export const createBatchSchema = z.object({
  purchaseDate: z.string().min(1, "Purchase date is required"),
  supplier: z.string().trim().min(1, "Supplier is required").max(120),
  productName: z.string().trim().min(2, "Product name is required").max(200),
  category: ProductCategoryEnum,
  quantityPurchased: z.coerce.number().int().positive("Quantity must be >= 1"),
  unitPriceCny: nonNegativeDecimalSchema.optional().nullable(),
  exchangeRate: nonNegativeDecimalSchema.optional().nullable(),
  basePricePkr: nonNegativeDecimalSchema,
  chinaDeliveryPkr: nonNegativeDecimalSchema.default("0"),
  internationalDeliveryPkr: nonNegativeDecimalSchema.default("0"),
  pakistanDeliveryPkr: nonNegativeDecimalSchema.default("0"),
  otherExpensePkr: nonNegativeDecimalSchema.default("0"),
  status: z.enum(["PURCHASED_IN_TRANSIT", "IN_STOCK"]).default("PURCHASED_IN_TRANSIT"),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const updateBatchStatusSchema = z.object({
  batchId: z.string().min(1),
  status: BatchStatusEnum,
});

export const createSaleSchema = z.object({
  saleDate: z.string().min(1, "Sale date is required"),
  inventoryBatchId: z.string().min(1, "Inventory batch is required"),
  itemDescriptionOverride: z.string().trim().max(200).optional().nullable(),
  isSplitComponent: z.boolean().default(false),
  quantitySold: z.coerce.number().int().min(0, "Quantity cannot be negative"),
  cogsOverridePkr: nonNegativeDecimalSchema.optional().nullable(),
  sellingPriceTotalPkr: positiveDecimalSchema,
  customerDeliveryPkr: nonNegativeDecimalSchema.default("0"),
  amountReceivedPkr: nonNegativeDecimalSchema,
  paymentMethod: PaymentMethodEnum,
  customerName: z.string().trim().min(1, "Customer name is required").max(120),
  shopName: z.string().trim().max(120).optional().nullable(),
  customerPhone: z.string().trim().max(40).optional().nullable(),
  customerCity: z.string().trim().max(80).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const createSplitComboSaleSchema = z.object({
  saleDate: z.string().min(1),
  inventoryBatchId: z.string().min(1),
  components: z
    .array(
      z.object({
        itemDescriptionOverride: z.string().trim().min(2).max(200),
        cogsAllocatedPkr: nonNegativeDecimalSchema,
        sellingPriceTotalPkr: positiveDecimalSchema,
        customerDeliveryPkr: nonNegativeDecimalSchema.default("0"),
        amountReceivedPkr: nonNegativeDecimalSchema,
        paymentMethod: PaymentMethodEnum,
        customerName: z.string().trim().min(1).max(120),
        shopName: z.string().trim().max(120).optional().nullable(),
        customerPhone: z.string().trim().max(40).optional().nullable(),
        customerCity: z.string().trim().max(80).optional().nullable(),
        remarks: z.string().trim().max(500).optional().nullable(),
      }),
    )
    .min(2, "Split combo requires at least 2 components"),
});

export const updateSalePaymentSchema = z.object({
  saleId: z.string().min(1),
  amountReceivedPkr: nonNegativeDecimalSchema,
  paymentMethod: PaymentMethodEnum.optional(),
});

export const createCapitalTransactionSchema = z.object({
  date: z.string().min(1, "Date is required"),
  shareholderId: z.string().min(1, "Shareholder is required"),
  type: CapitalTransactionTypeEnum,
  amountPkr: positiveDecimalSchema,
  purpose: z.string().trim().max(200).optional().nullable(),
  remarks: z.string().trim().max(500).optional().nullable(),
});

export const createShareholderSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  joinedDate: z.string().min(1),
  notes: z.string().trim().max(300).optional().nullable(),
  createUserAccount: z.boolean().default(false),
  email: z.string().email().optional().nullable(),
  password: z.string().min(8).optional().nullable(),
});

export const createEquitySnapshotSchema = z
  .object({
    effectiveFrom: z.string().min(1, "Effective date is required"),
    note: z.string().trim().max(300).optional().nullable(),
    allocations: z
      .array(
        z.object({
          shareholderId: z.string().min(1),
          percentage: nonNegativeDecimalSchema,
        }),
      )
      .min(1),
  })
  .refine((data) => validateEquityTotal(data.allocations), {
    message: "Equity allocations must sum to exactly 100.00%",
    path: ["allocations"],
  });

export const IndirectExpenseCategoryEnum = z.enum([
  "FOOD_REFRESHMENTS",
  "TEAM_MEETINGS",
  "TRAVEL_TRANSPORT",
  "CHINESE_PAYMENT_FEES",
  "GIFTS_HOSPITALITY",
  "PACKAGING_SUPPLIES",
  "WARRANTY_RMA",
  "OTHER",
]);

export const createIndirectExpenseSchema = z.object({
  date: z.string().min(1, "Date is required"),
  title: z.string().trim().min(2, "Title is required").max(150),
  category: IndirectExpenseCategoryEnum,
  amountPkr: positiveDecimalSchema,
  paymentMethod: PaymentMethodEnum.default("CASH_IN_HAND"),
  deductFromProfit: z.boolean().default(true),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateIndirectExpenseSchema = createIndirectExpenseSchema.extend({
  expenseId: z.string().min(1),
});
