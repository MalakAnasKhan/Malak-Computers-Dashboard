import type {
  BatchStatus,
  CapitalTransactionType,
  IndirectExpenseCategory,
  PaymentMethod,
  PaymentStatus,
  ProductCategory,
} from "@prisma/client";

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  GRAPHIC_CARD: "Graphic Card",
  MOTHERBOARD: "Motherboard",
  PROCESSOR: "Processor",
  COMBO: "Combo",
  RAM: "RAM",
  STORAGE: "Storage",
  COOLING: "Cooling",
  PSU: "PSU",
  CASE: "Case",
  ACCESSORIES_OTHER: "Accessories / Other",
};

export const BATCH_STATUS_LABELS: Record<BatchStatus, string> = {
  PURCHASED_IN_TRANSIT: "Purchased / In-Transit",
  IN_STOCK: "In Stock",
  PARTIALLY_SOLD: "Partially Sold",
  SOLD_OUT: "Sold Out",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  RECEIVED: "Received",
  PARTIAL: "Partial",
  PENDING: "Pending",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  ONLINE_TRANSFER: "Online Transfer",
  CASH_IN_HAND: "Cash in Hand",
  RAAST: "Raast",
  BANK_DEPOSIT: "Bank Deposit",
};

export const CAPITAL_TX_LABELS: Record<CapitalTransactionType, string> = {
  INVESTMENT: "Investment",
  WITHDRAWAL: "Withdrawal",
  LEGACY_INVESTMENT: "Legacy Investment",
  LEGACY_WITHDRAWAL: "Legacy Withdrawal",
  LEGACY_LOSS: "Legacy Loss",
};

export const INDIRECT_EXPENSE_CATEGORY_LABELS: Record<
  IndirectExpenseCategory,
  string
> = {
  FOOD_REFRESHMENTS: "Food & Refreshments",
  TEAM_MEETINGS: "Team Meetings",
  TRAVEL_TRANSPORT: "Travel & Fuel / Transport",
  CHINESE_PAYMENT_FEES: "Chinese Payment / Exchange Fees",
  GIFTS_HOSPITALITY: "Client Gifts & Hospitality",
  PACKAGING_SUPPLIES: "Packaging & Supplies",
  WARRANTY_RMA: "Warranty & RMA",
  OTHER: "Other Overhead",
};

export const KNOWN_SHOPS = [
  "Crown Computers",
  "RB Tech",
  "Gaming PC Zone",
  "Mentor Gaming Store",
  "Renderstad",
  "MSI Revolution",
] as const;
