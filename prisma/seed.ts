try {
  process.loadEnvFile?.();
} catch {
  // .env not present (e.g. environment variables already injected)
}
import bcrypt from "bcryptjs";
import {
  BatchStatus,
  CapitalTransactionType,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  PrismaClient,
  ProductCategory,
  ShareholderStatus,
  UserRole,
} from "@prisma/client";
import {
  allocateProfitAcrossShareholders,
  computeBatchCosts,
  computeSaleFinancials,
  derivePaymentStatus,
  toDecimal,
} from "../src/lib/calculations";

export const seedPrisma = new PrismaClient();
const prisma = seedPrisma;

interface BatchSeedRow {
  batchCode: string;
  purchaseDate: string;
  supplier: string;
  productName: string;
  category: ProductCategory;
  quantityPurchased: number;
  unitPriceCny?: string;
  basePricePkr: string;
  chinaDeliveryPkr?: string;
  internationalDeliveryPkr?: string;
  pakistanDeliveryPkr?: string;
  otherExpensePkr?: string;
  expectedTotalCost: string;
  status: BatchStatus;
  remarks?: string;
  sale?: {
    saleDate: string;
    quantitySold: number;
    sellingPriceTotalPkr: string;
    amountReceivedPkr: string;
    paymentMethod: PaymentMethod;
    customerName: string;
    shopName?: string;
    customerPhone: string;
    customerCity: string;
    remarks?: string;
    expectedNetProfit: string;
    tierOverride?: 1 | 2 | 3 | 4;
  };
}

const ACTUAL_BATCHES: BatchSeedRow[] = [
  {
    batchCode: "MC-26-001",
    purchaseDate: "2026-08-07",
    supplier: "China",
    productName: "RTX 3070",
    category: "GRAPHIC_CARD",
    quantityPurchased: 1,
    basePricePkr: "60900",
    internationalDeliveryPkr: "15000",
    expectedTotalCost: "75900",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-08-13",
      quantitySold: 1,
      sellingPriceTotalPkr: "82000",
      amountReceivedPkr: "82000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Tariq Khan",
      shopName: "Crown Computers",
      customerPhone: "00923420931244",
      customerCity: "Swat",
      remarks: "Crown Computers",
      expectedNetProfit: "6100",
    },
  },
  {
    batchCode: "MC-26-002",
    purchaseDate: "2026-08-07",
    supplier: "China",
    productName: "RTX 3070",
    category: "GRAPHIC_CARD",
    quantityPurchased: 1,
    basePricePkr: "60900",
    internationalDeliveryPkr: "9202",
    expectedTotalCost: "70102",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-08-23",
      quantitySold: 1,
      sellingPriceTotalPkr: "85000",
      amountReceivedPkr: "85000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Muhammad Hasnat",
      customerPhone: "00923405425058",
      customerCity: "Rawalpindi",
      expectedNetProfit: "14898",
      tierOverride: 1,
    },
  },
  {
    batchCode: "MC-26-003",
    purchaseDate: "2026-08-12",
    supplier: "China",
    productName: "RTX 2080 Super",
    category: "GRAPHIC_CARD",
    quantityPurchased: 1,
    basePricePkr: "53070",
    internationalDeliveryPkr: "4500",
    pakistanDeliveryPkr: "1500",
    expectedTotalCost: "59070",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-08-20",
      quantitySold: 1,
      sellingPriceTotalPkr: "67000",
      amountReceivedPkr: "67000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Muhammad Fayyaz",
      shopName: "RB Tech",
      customerPhone: "00923159500716",
      customerCity: "Peshawar",
      remarks: "RB Tech",
      expectedNetProfit: "7930",
    },
  },
  {
    batchCode: "MC-26-004",
    purchaseDate: "2026-08-12",
    supplier: "China",
    productName: "RTX 3080",
    category: "GRAPHIC_CARD",
    quantityPurchased: 1,
    basePricePkr: "95340",
    internationalDeliveryPkr: "4500",
    pakistanDeliveryPkr: "1500",
    expectedTotalCost: "101340",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-08-20",
      quantitySold: 1,
      sellingPriceTotalPkr: "112000",
      amountReceivedPkr: "112000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Muhammad Fayyaz",
      shopName: "RB Tech",
      customerPhone: "00923159500716",
      customerCity: "Peshawar",
      remarks: "RB Tech",
      expectedNetProfit: "10660",
    },
  },
  {
    batchCode: "MC-26-005",
    purchaseDate: "2026-08-12",
    supplier: "China",
    productName: "i7 13 Gen & Z790-E",
    category: "COMBO",
    quantityPurchased: 1,
    basePricePkr: "82340",
    internationalDeliveryPkr: "4600",
    pakistanDeliveryPkr: "1000",
    expectedTotalCost: "87940",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-08-19",
      quantitySold: 1,
      sellingPriceTotalPkr: "110000",
      amountReceivedPkr: "110000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Kashif Zulfiqar",
      shopName: "Gaming PC Zone",
      customerPhone: "00923343465500",
      customerCity: "Rawalpindi",
      remarks: "Gaming PC Zone",
      expectedNetProfit: "22060",
    },
  },
  {
    batchCode: "MC-26-006",
    purchaseDate: "2026-08-20",
    supplier: "China",
    productName: "Rog Strix X870E",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    basePricePkr: "78260",
    internationalDeliveryPkr: "8600",
    otherExpensePkr: "500",
    expectedTotalCost: "87360",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-08-25",
      quantitySold: 1,
      sellingPriceTotalPkr: "105000",
      amountReceivedPkr: "105000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Kashif Zulfiqar",
      shopName: "Gaming PC Zone",
      customerPhone: "00923343465500",
      customerCity: "Rawalpindi",
      remarks: "Gaming PC Zone",
      expectedNetProfit: "17640",
    },
  },
  {
    batchCode: "MC-26-007",
    purchaseDate: "2026-08-22",
    supplier: "China",
    productName: "3 x (Aorus Z790-E + i7 13700KF)",
    category: "COMBO",
    quantityPurchased: 3,
    basePricePkr: "230910",
    chinaDeliveryPkr: "2208",
    internationalDeliveryPkr: "24000",
    pakistanDeliveryPkr: "975",
    otherExpensePkr: "675",
    expectedTotalCost: "258768",
    remarks: "3 x (Aorus Z790-E + i7 13700KF)",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-09-20",
      quantitySold: 3,
      sellingPriceTotalPkr: "276000",
      amountReceivedPkr: "276000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Muhammad Fayyaz",
      shopName: "RB Tech",
      customerPhone: "00923159500716",
      customerCity: "Peshawar",
      remarks: "RB Tech",
      expectedNetProfit: "17232",
    },
  },
  {
    batchCode: "MC-26-008",
    purchaseDate: "2026-08-23",
    supplier: "China",
    productName: "B760-M DDR4 & i5 14 Gen",
    category: "COMBO",
    quantityPurchased: 1,
    basePricePkr: "65274",
    chinaDeliveryPkr: "1000",
    internationalDeliveryPkr: "8000",
    pakistanDeliveryPkr: "400",
    otherExpensePkr: "880",
    expectedTotalCost: "75554",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-09-17",
      quantitySold: 1,
      sellingPriceTotalPkr: "87000",
      amountReceivedPkr: "87000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Kashif Zulfiqar",
      shopName: "Gaming PC Zone",
      customerPhone: "00923343465500",
      customerCity: "Rawalpindi",
      remarks: "Gaming PC Zone",
      expectedNetProfit: "11446",
    },
  },
  {
    batchCode: "MC-26-009",
    purchaseDate: "2026-08-25",
    supplier: "China",
    productName: "1 x (Aorus Z790-E + i7 13700KF)",
    category: "COMBO",
    quantityPurchased: 1,
    basePricePkr: "76970",
    chinaDeliveryPkr: "737",
    internationalDeliveryPkr: "8000",
    pakistanDeliveryPkr: "325",
    otherExpensePkr: "225",
    expectedTotalCost: "86257",
    remarks: "1 x (Aorus Z790-E + i7 13700KF)",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-09-27",
      quantitySold: 1,
      sellingPriceTotalPkr: "90000",
      amountReceivedPkr: "90000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Kashif Zulfiqar",
      shopName: "Gaming PC Zone",
      customerPhone: "00923343465500",
      customerCity: "Rawalpindi",
      remarks: "Gaming PC Zone",
      expectedNetProfit: "3743",
    },
  },
  {
    batchCode: "MC-26-010",
    purchaseDate: "2026-08-31",
    supplier: "China",
    productName: "Aorus Elite B550M & AMD Ryzen 5 5600x",
    category: "COMBO",
    quantityPurchased: 1,
    basePricePkr: "42140",
    chinaDeliveryPkr: "500",
    internationalDeliveryPkr: "8000",
    pakistanDeliveryPkr: "400",
    expectedTotalCost: "51040",
    remarks:
      "B550M sold to Kashif for 22k & Processor sold to Crown Computer for 34k",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-10",
      quantitySold: 1,
      sellingPriceTotalPkr: "56000",
      amountReceivedPkr: "56000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Kashif Zulfiqar/Tariq Khan",
      shopName: "Gaming PC Zone / Crown Computers",
      customerPhone: "00923343465500",
      customerCity: "Rawalpindi",
      remarks:
        "Processor sold to Crown Computers for 34k & Motherboard sold to Kashif for 22k",
      expectedNetProfit: "4960",
      tierOverride: 3,
    },
  },
  {
    batchCode: "MC-26-011",
    purchaseDate: "2026-08-31",
    supplier: "China",
    productName: "AMD Ryzen 5 5600x",
    category: "PROCESSOR",
    quantityPurchased: 1,
    basePricePkr: "27950",
    chinaDeliveryPkr: "500",
    internationalDeliveryPkr: "1500",
    pakistanDeliveryPkr: "130",
    expectedTotalCost: "30080",
    remarks: "Naked 5600x",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-09-19",
      quantitySold: 1,
      sellingPriceTotalPkr: "34000",
      amountReceivedPkr: "34000",
      paymentMethod: "CASH_IN_HAND",
      customerName: "Tariq Khan",
      shopName: "Crown Computers",
      customerPhone: "00923420931244",
      customerCity: "Swat Market Mingora Swat",
      remarks: "Crown Computers",
      expectedNetProfit: "3920",
    },
  },
  {
    batchCode: "MC-26-012",
    purchaseDate: "2026-09-10",
    supplier: "China",
    productName: "Z890 Aorus Pro Ice",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "1188",
    basePricePkr: "51084",
    internationalDeliveryPkr: "9000",
    pakistanDeliveryPkr: "500",
    otherExpensePkr: "1400",
    expectedTotalCost: "61984",
    remarks: "Z890 Aorus Pro Ice",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-12",
      quantitySold: 1,
      sellingPriceTotalPkr: "65400",
      amountReceivedPkr: "65400",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Kashif Zulfiqar",
      shopName: "Gaming PC Zone",
      customerPhone: "00923343465500",
      customerCity: "Rawalpindi",
      remarks: "400 for delivery",
      expectedNetProfit: "3416",
    },
  },
  {
    batchCode: "MC-26-013",
    purchaseDate: "2026-09-18",
    supplier: "China",
    productName: "Gigabyte X870-E Aorus Pro Ice",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "1250",
    basePricePkr: "53750",
    internationalDeliveryPkr: "9000",
    pakistanDeliveryPkr: "500",
    otherExpensePkr: "1500",
    expectedTotalCost: "64750",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-14",
      quantitySold: 1,
      sellingPriceTotalPkr: "80500",
      amountReceivedPkr: "80500",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Hassan",
      shopName: "Mentor Gaming Store",
      customerPhone: "00923365631551",
      customerCity: "Rawalpindi",
      remarks: "Mentor Gaming Store",
      expectedNetProfit: "15750",
    },
  },
  {
    batchCode: "MC-26-014",
    purchaseDate: "2026-09-20",
    supplier: "China",
    productName: "X870 Aorus Elite Wifi7 Ice",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "1020",
    basePricePkr: "44129",
    internationalDeliveryPkr: "9000",
    pakistanDeliveryPkr: "500",
    otherExpensePkr: "1500",
    expectedTotalCost: "55129",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-14",
      quantitySold: 1,
      sellingPriceTotalPkr: "75000",
      amountReceivedPkr: "75000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Hassan",
      shopName: "Mentor Gaming Store",
      customerPhone: "00923365631551",
      customerCity: "Rawalpindi",
      remarks: "Mentor Gaming Store",
      expectedNetProfit: "19871",
    },
  },
  {
    batchCode: "MC-26-015",
    purchaseDate: "2026-09-21",
    supplier: "China",
    productName: "Rog Strix X870-A Gaming Wifi",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "1188",
    basePricePkr: "51399",
    internationalDeliveryPkr: "9000",
    pakistanDeliveryPkr: "500",
    otherExpensePkr: "1500",
    expectedTotalCost: "62399",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-16",
      quantitySold: 1,
      sellingPriceTotalPkr: "85000",
      amountReceivedPkr: "85000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Imran Javed",
      shopName: "Star TV Electronics",
      customerPhone: "00923365585518",
      customerCity: "Rawalpindi",
      remarks: "Star TV Electronics",
      expectedNetProfit: "22601",
    },
  },
  {
    batchCode: "MC-26-016",
    purchaseDate: "2026-09-22",
    supplier: "China",
    productName: "Rog Strix Z790-A Gaming Wifi + i7 13700KF",
    category: "COMBO",
    quantityPurchased: 1,
    unitPriceCny: "1900",
    basePricePkr: "82080",
    internationalDeliveryPkr: "9000",
    pakistanDeliveryPkr: "2400",
    otherExpensePkr: "1500",
    expectedTotalCost: "94980",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-08",
      quantitySold: 1,
      sellingPriceTotalPkr: "115000",
      amountReceivedPkr: "115000",
      paymentMethod: "CASH_IN_HAND",
      customerName: "Malak Fahad Ullah",
      shopName: "Renderstad",
      customerPhone: "00923495608806",
      customerCity: "Rahimabad Mingora Swat",
      remarks: "Renderstad",
      expectedNetProfit: "20020",
    },
  },
  {
    batchCode: "MC-26-017",
    purchaseDate: "2026-09-22",
    supplier: "China",
    productName: "Intel Core Ultra 7 270k Plus",
    category: "PROCESSOR",
    quantityPurchased: 1,
    unitPriceCny: "1810",
    basePricePkr: "77842",
    internationalDeliveryPkr: "1575",
    otherExpensePkr: "600",
    expectedTotalCost: "80017",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-12",
      quantitySold: 1,
      sellingPriceTotalPkr: "85100",
      amountReceivedPkr: "85100",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Kashif Zulfiqar",
      shopName: "Gaming PC Zone",
      customerPhone: "00923343465500",
      customerCity: "Rawalpindi",
      remarks: "100 for delivery",
      expectedNetProfit: "5083",
    },
  },
  {
    batchCode: "MC-26-018",
    purchaseDate: "2026-09-26",
    supplier: "China",
    productName: "AMD Ryzen 7 7800X3D",
    category: "PROCESSOR",
    quantityPurchased: 1,
    unitPriceCny: "1500",
    basePricePkr: "64800",
    internationalDeliveryPkr: "1575",
    otherExpensePkr: "600",
    expectedTotalCost: "66975",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-14",
      quantitySold: 1,
      sellingPriceTotalPkr: "75000",
      amountReceivedPkr: "75000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Hassan",
      shopName: "Mentor Gaming Store",
      customerPhone: "00923365631551",
      customerCity: "Rawalpindi",
      remarks: "Mentor Gaming Store",
      expectedNetProfit: "8025",
    },
  },
  {
    batchCode: "MC-26-019",
    purchaseDate: "2026-09-27",
    supplier: "China",
    productName: "3 x (Mag B550M Mortar)",
    category: "MOTHERBOARD",
    quantityPurchased: 3,
    unitPriceCny: "1310",
    basePricePkr: "56592",
    internationalDeliveryPkr: "27000",
    expectedTotalCost: "83592",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-27",
      quantitySold: 3,
      sellingPriceTotalPkr: "85580",
      amountReceivedPkr: "85580",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Tariq Khan",
      shopName: "Crown Computers",
      customerPhone: "00923420931244",
      customerCity: "Swat Market Mingora Swat",
      remarks: "To Different Shopkeepers",
      expectedNetProfit: "1988",
    },
  },
  {
    batchCode: "MC-26-020",
    purchaseDate: "2026-09-28",
    supplier: "China",
    productName: "Colorful iGame GeForce RTX 3070 Ultra White OC",
    category: "GRAPHIC_CARD",
    quantityPurchased: 1,
    unitPriceCny: "1800",
    basePricePkr: "77760",
    internationalDeliveryPkr: "7508",
    pakistanDeliveryPkr: "1000",
    expectedTotalCost: "86268",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-08",
      quantitySold: 1,
      sellingPriceTotalPkr: "90000",
      amountReceivedPkr: "90000",
      paymentMethod: "CASH_IN_HAND",
      customerName: "Malak Fahad Ullah",
      shopName: "Renderstad",
      customerPhone: "00923495608806",
      customerCity: "Rahimabad Mingora Swat",
      remarks: "Renderstad",
      expectedNetProfit: "3732",
    },
  },
  {
    batchCode: "MC-26-021",
    purchaseDate: "2026-09-29",
    supplier: "China",
    productName: "2TB NVME Gen 4",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 1,
    unitPriceCny: "1180",
    basePricePkr: "50976",
    internationalDeliveryPkr: "1000",
    pakistanDeliveryPkr: "220",
    otherExpensePkr: "350",
    expectedTotalCost: "52546",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-08",
      quantitySold: 1,
      sellingPriceTotalPkr: "60000",
      amountReceivedPkr: "60000",
      paymentMethod: "CASH_IN_HAND",
      customerName: "Malak Fahad Ullah",
      shopName: "Renderstad",
      customerPhone: "00923495608806",
      customerCity: "Rahimabad Mingora Swat",
      remarks: "Renderstad",
      expectedNetProfit: "7454",
    },
  },
  {
    batchCode: "MC-26-022",
    purchaseDate: "2026-09-30",
    supplier: "Kashifa Maza",
    productName: "Sama L50 360mm Liquid CPU Cooler",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 1,
    basePricePkr: "14000",
    otherExpensePkr: "1000",
    expectedTotalCost: "15000",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-08",
      quantitySold: 1,
      sellingPriceTotalPkr: "15000",
      amountReceivedPkr: "15000",
      paymentMethod: "CASH_IN_HAND",
      customerName: "Malak Fahad Ullah",
      shopName: "Renderstad",
      customerPhone: "00923495608806",
      customerCity: "Rahimabad Mingora Swat",
      remarks: "Renderstad",
      expectedNetProfit: "0",
    },
  },
  {
    batchCode: "MC-26-023",
    purchaseDate: "2026-09-30",
    supplier: "Kashifa Maza",
    productName: "Lexar Thor OC 16GB (2x8GB) 6000Mhz",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 1,
    basePricePkr: "50000",
    expectedTotalCost: "50000",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-08",
      quantitySold: 1,
      sellingPriceTotalPkr: "50000",
      amountReceivedPkr: "50000",
      paymentMethod: "CASH_IN_HAND",
      customerName: "Malak Fahad Ullah",
      shopName: "Renderstad",
      customerPhone: "00923495608806",
      customerCity: "Rahimabad Mingora Swat",
      remarks: "Renderstad",
      expectedNetProfit: "0",
    },
  },
  {
    batchCode: "MC-26-024",
    purchaseDate: "2026-09-30",
    supplier: "Kashifa Maza",
    productName: "White Aquarium Fish Tank ATX Case",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 1,
    basePricePkr: "14500",
    otherExpensePkr: "500",
    expectedTotalCost: "15000",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-08",
      quantitySold: 1,
      sellingPriceTotalPkr: "15000",
      amountReceivedPkr: "15000",
      paymentMethod: "CASH_IN_HAND",
      customerName: "Malak Fahad Ullah",
      shopName: "Renderstad",
      customerPhone: "00923495608806",
      customerCity: "Rahimabad Mingora Swat",
      remarks: "Renderstad",
      expectedNetProfit: "0",
    },
  },
  {
    batchCode: "MC-26-025",
    purchaseDate: "2026-10-03",
    supplier: "China",
    productName: "AMD Ryzen 7 7800X3D",
    category: "PROCESSOR",
    quantityPurchased: 1,
    unitPriceCny: "1500",
    basePricePkr: "66690",
    internationalDeliveryPkr: "1575",
    otherExpensePkr: "500",
    expectedTotalCost: "68765",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-14",
      quantitySold: 1,
      sellingPriceTotalPkr: "76000",
      amountReceivedPkr: "76000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Muhammad Ismail",
      customerPhone: "00923356439696",
      customerCity: "Sahiwal",
      expectedNetProfit: "7235",
    },
  },
  {
    batchCode: "MC-26-026",
    purchaseDate: "2026-10-04",
    supplier: "China",
    productName: "2 x (AMD Ryzen 5 5600x)",
    category: "PROCESSOR",
    quantityPurchased: 2,
    unitPriceCny: "1310",
    basePricePkr: "56592",
    internationalDeliveryPkr: "3150",
    expectedTotalCost: "59742",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-14",
      quantitySold: 2,
      sellingPriceTotalPkr: "60000",
      amountReceivedPkr: "60000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Hassan",
      shopName: "Mentor Gaming Store",
      customerPhone: "00923365631551",
      customerCity: "Rawalpindi",
      remarks: "Mentor Gaming Store",
      expectedNetProfit: "258",
    },
  },
  {
    batchCode: "MC-26-027",
    purchaseDate: "2026-10-04",
    supplier: "China",
    productName: "1 x (AMD Ryzen 5 5600)",
    category: "PROCESSOR",
    quantityPurchased: 1,
    unitPriceCny: "620",
    basePricePkr: "26784",
    internationalDeliveryPkr: "1575",
    expectedTotalCost: "28359",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-27",
      quantitySold: 1,
      sellingPriceTotalPkr: "29000",
      amountReceivedPkr: "29000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Tariq Khan",
      shopName: "Crown Computers",
      customerPhone: "00923420931244",
      customerCity: "Swat Market Mingora Swat",
      remarks: "Crown Computers",
      expectedNetProfit: "641",
    },
  },
  {
    batchCode: "MC-26-028",
    purchaseDate: "2026-10-12",
    supplier: "China",
    productName: "Rog Strix Z790-A Gaming Wifi + i7 13700KF",
    category: "COMBO",
    quantityPurchased: 1,
    unitPriceCny: "1850",
    basePricePkr: "79735",
    internationalDeliveryPkr: "10575",
    pakistanDeliveryPkr: "500",
    otherExpensePkr: "1350",
    expectedTotalCost: "92160",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-10",
      quantitySold: 1,
      sellingPriceTotalPkr: "110000",
      amountReceivedPkr: "110000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Muhammad Zeeshan Khalid",
      shopName: "MSI Revolution",
      customerPhone: "00923217005335",
      customerCity: "Bahawalpur",
      remarks: "MSI Revolution",
      expectedNetProfit: "17840",
    },
  },
  {
    batchCode: "MC-26-029",
    purchaseDate: "2026-10-15",
    supplier: "China",
    productName: "Rog Strix Z790-A Gaming Wifi + i7 13700KF",
    category: "COMBO",
    quantityPurchased: 1,
    unitPriceCny: "1920",
    basePricePkr: "82752",
    internationalDeliveryPkr: "10575",
    pakistanDeliveryPkr: "500",
    otherExpensePkr: "1000",
    expectedTotalCost: "94827",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-10",
      quantitySold: 1,
      sellingPriceTotalPkr: "110000",
      amountReceivedPkr: "110000",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "Muhammad Zeeshan Khalid",
      shopName: "MSI Revolution",
      customerPhone: "00923217005335",
      customerCity: "Bahawalpur",
      remarks: "MSI Revolution",
      expectedNetProfit: "15173",
    },
  },
  {
    batchCode: "MC-26-030",
    purchaseDate: "2026-10-18",
    supplier: "China",
    productName: "ARGB Neon Extension Cable",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 10,
    unitPriceCny: "470",
    basePricePkr: "20257",
    internationalDeliveryPkr: "10000",
    pakistanDeliveryPkr: "710",
    expectedTotalCost: "30967",
    remarks: "Sold for: 4900 + 4950",
    status: "IN_STOCK",
  },
  {
    batchCode: "MC-26-031",
    purchaseDate: "2026-11-02",
    supplier: "Kashifa Maza",
    productName: "Corsair RM 750Watt 80 Plus Gold",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 1,
    basePricePkr: "14000",
    expectedTotalCost: "14000",
    status: "SOLD_OUT",
    sale: {
      saleDate: "2026-11-08",
      quantitySold: 1,
      sellingPriceTotalPkr: "14000",
      amountReceivedPkr: "14000",
      paymentMethod: "CASH_IN_HAND",
      customerName: "Malak Fahad Ullah",
      shopName: "Renderstad",
      customerPhone: "00923495608806",
      customerCity: "Rahimabad Mingora Swat",
      remarks: "Renderstad",
      expectedNetProfit: "0",
    },
  },
  {
    batchCode: "MC-26-032",
    purchaseDate: "2026-11-11",
    supplier: "China",
    productName: "Gigabyte X870 Aorus Elite Wifi7 Ice",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "930",
    basePricePkr: "40223",
    expectedTotalCost: "40223",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-033",
    purchaseDate: "2026-11-11",
    supplier: "China",
    productName: "ASUS ROG Strix Z890 Snow Edition",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "1300",
    basePricePkr: "56225",
    expectedTotalCost: "56225",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-034",
    purchaseDate: "2026-11-11",
    supplier: "China",
    productName: "Intel Core Ultra 7 270k Plus",
    category: "PROCESSOR",
    quantityPurchased: 1,
    unitPriceCny: "1800",
    basePricePkr: "77850",
    expectedTotalCost: "77850",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-035",
    purchaseDate: "2026-11-18",
    supplier: "China",
    productName: "Gigabyte X870-E Aorus Pro Ice",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "1300",
    basePricePkr: "56225",
    expectedTotalCost: "56225",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-036",
    purchaseDate: "2026-11-20",
    supplier: "China",
    productName: "ROG Strix X870-A Gaming Wifi",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "1300",
    basePricePkr: "56225",
    expectedTotalCost: "56225",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-037",
    purchaseDate: "2026-11-20",
    supplier: "China",
    productName: "ROG Strix X870-A Gaming Wifi",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "1300",
    basePricePkr: "56225",
    expectedTotalCost: "56225",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-038",
    purchaseDate: "2026-11-18",
    supplier: "China",
    productName: "ROG Strix Z790-A Gaming Wifi+ i7 14700kf",
    category: "COMBO",
    quantityPurchased: 1,
    unitPriceCny: "2050",
    basePricePkr: "88662",
    expectedTotalCost: "88662",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-039",
    purchaseDate: "2026-11-19",
    supplier: "China",
    productName: "ROG Strix Z790-F Gaming Wifi",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "680",
    basePricePkr: "29410",
    expectedTotalCost: "29410",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-040",
    purchaseDate: "2026-11-20",
    supplier: "China",
    productName: "ROG Crosshair X870-E Hero",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "2550",
    basePricePkr: "110287",
    expectedTotalCost: "110287",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-041",
    purchaseDate: "2026-11-25",
    supplier: "China",
    productName: "MSI MPG Z790 Edge Max Wifi",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "550",
    basePricePkr: "23787",
    expectedTotalCost: "23787",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-042",
    purchaseDate: "2026-11-26",
    supplier: "China",
    productName: "ROG Strix B850-G Gaming Wifi",
    category: "MOTHERBOARD",
    quantityPurchased: 1,
    unitPriceCny: "980",
    basePricePkr: "42385",
    expectedTotalCost: "42385",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-043",
    purchaseDate: "2026-11-28",
    supplier: "China",
    productName: "Machenike RGB 32GB (2x16GB) DDR5-6000 CL38",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 1,
    unitPriceCny: "2250",
    basePricePkr: "99000",
    expectedTotalCost: "99000",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    batchCode: "MC-26-044",
    purchaseDate: "2026-11-29",
    supplier: "China",
    productName: "AMD Ryzen 7 9800X3D",
    category: "PROCESSOR",
    quantityPurchased: 1,
    unitPriceCny: "2350",
    basePricePkr: "103400",
    expectedTotalCost: "103400",
    status: "PURCHASED_IN_TRANSIT",
  },
];

export async function seedDatabase() {
  console.log("Resetting and seeding Malak Computers exact production data...");

  // Clear all existing records in dependency order
  await prisma.auditLog.deleteMany();
  await prisma.indirectExpenseAllocation.deleteMany();
  await prisma.indirectExpense.deleteMany();
  await prisma.saleProfitAllocation.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.inventoryBatch.deleteMany();
  await prisma.capitalTransaction.deleteMany();
  await prisma.equityAllocation.deleteMany();
  await prisma.equitySnapshot.deleteMany();
  await prisma.generalExpense.deleteMany();
  await prisma.user.deleteMany();
  await prisma.shareholder.deleteMany();

  const adminPasswordHash = await bcrypt.hash("Admin@Malak2026!", 12);
  const investorPasswordHash = await bcrypt.hash("Investor@2026!", 12);

  // 1. Create Shareholders
  const owner = await prisma.shareholder.create({
    data: {
      name: "Malak Computers",
      isOwner: true,
      status: ShareholderStatus.ACTIVE,
      joinedDate: new Date("2026-08-01T00:00:00.000Z"),
      notes: "Owner — Malak Anas Khan (79% current equity)",
    },
  });

  const tourDeSwat = await prisma.shareholder.create({
    data: {
      name: "Tour De Swat",
      isOwner: false,
      status: ShareholderStatus.ACTIVE,
      joinedDate: new Date("2026-08-01T00:00:00.000Z"),
      notes: "Initial external investor (PKR 450,000 active capital)",
    },
  });

  const zahidullah = await prisma.shareholder.create({
    data: {
      name: "Zahidullah Khan",
      isOwner: false,
      status: ShareholderStatus.ACTIVE,
      joinedDate: new Date("2026-09-17T00:00:00.000Z"),
      notes: "Joined Sep 17, 2026 (PKR 150,000 active capital)",
    },
  });

  const kamilMother = await prisma.shareholder.create({
    data: {
      name: "Kamil Mother",
      isOwner: false,
      status: ShareholderStatus.ACTIVE,
      joinedDate: new Date("2026-10-19T00:00:00.000Z"),
      notes: "Joined Oct 19, 2026 (PKR 250,000 active capital)",
    },
  });

  // 2. Create Users linked to Shareholders
  const adminUser = await prisma.user.create({
    data: {
      name: "Malak Anas Khan",
      email: "admin@malakcomputers.pk",
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
      shareholderId: owner.id,
    },
  });

  await prisma.user.createMany({
    data: [
      {
        name: "Tour De Swat",
        email: "tourdeswat@malakcomputers.pk",
        passwordHash: investorPasswordHash,
        role: UserRole.INVESTOR,
        shareholderId: tourDeSwat.id,
      },
      {
        name: "Zahidullah Khan",
        email: "zahid@malakcomputers.pk",
        passwordHash: investorPasswordHash,
        role: UserRole.INVESTOR,
        shareholderId: zahidullah.id,
      },
      {
        name: "Kamil Mother",
        email: "kamil@malakcomputers.pk",
        passwordHash: investorPasswordHash,
        role: UserRole.INVESTOR,
        shareholderId: kamilMother.id,
      },
    ],
  });

  // 3. Create Exact 4 Historical Equity Tiers (Half-open intervals [effectiveFrom, effectiveTo))
  const tier1 = await prisma.equitySnapshot.create({
    data: {
      effectiveFrom: new Date("2026-08-01T00:00:00.000Z"),
      effectiveTo: new Date("2026-08-19T00:00:00.000Z"),
      note: "Tier 1 (2026-08-01 to 2026-08-18): Applies to MC-26-001 & MC-26-002",
      allocations: {
        create: [
          { shareholderId: tourDeSwat.id, percentage: new Prisma.Decimal("5.00") },
          { shareholderId: owner.id, percentage: new Prisma.Decimal("95.00") },
        ],
      },
    },
    include: { allocations: { include: { shareholder: true } } },
  });

  const tier2 = await prisma.equitySnapshot.create({
    data: {
      effectiveFrom: new Date("2026-08-19T00:00:00.000Z"),
      effectiveTo: new Date("2026-09-17T00:00:00.000Z"),
      note: "Tier 2 (2026-08-19 to 2026-09-16): Applies to MC-26-003 through MC-26-006",
      allocations: {
        create: [
          { shareholderId: tourDeSwat.id, percentage: new Prisma.Decimal("15.00") },
          { shareholderId: owner.id, percentage: new Prisma.Decimal("85.00") },
        ],
      },
    },
    include: { allocations: { include: { shareholder: true } } },
  });

  const tier3 = await prisma.equitySnapshot.create({
    data: {
      effectiveFrom: new Date("2026-09-17T00:00:00.000Z"),
      effectiveTo: new Date("2026-10-19T00:00:00.000Z"),
      note: "Tier 3 (2026-09-17 to 2026-10-18): Applies to MC-26-007..009, MC-26-010, MC-26-011",
      allocations: {
        create: [
          { shareholderId: tourDeSwat.id, percentage: new Prisma.Decimal("12.00") },
          { shareholderId: zahidullah.id, percentage: new Prisma.Decimal("4.00") },
          { shareholderId: owner.id, percentage: new Prisma.Decimal("84.00") },
        ],
      },
    },
    include: { allocations: { include: { shareholder: true } } },
  });

  const tier4 = await prisma.equitySnapshot.create({
    data: {
      effectiveFrom: new Date("2026-10-19T00:00:00.000Z"),
      effectiveTo: null,
      note: "Tier 4 (2026-10-19 onward — Current Active): Applies to MC-26-012..029, MC-26-031, and future sales",
      allocations: {
        create: [
          { shareholderId: tourDeSwat.id, percentage: new Prisma.Decimal("12.00") },
          { shareholderId: zahidullah.id, percentage: new Prisma.Decimal("4.00") },
          { shareholderId: kamilMother.id, percentage: new Prisma.Decimal("5.00") },
          { shareholderId: owner.id, percentage: new Prisma.Decimal("79.00") },
        ],
      },
    },
    include: { allocations: { include: { shareholder: true } } },
  });

  const tiersByNumber = { 1: tier1, 2: tier2, 3: tier3, 4: tier4 } as const;
  const allSnapshots = [tier1, tier2, tier3, tier4];

  function resolveSnapshot(saleDate: Date, tierOverride?: 1 | 2 | 3 | 4) {
    if (tierOverride) {
      return tiersByNumber[tierOverride];
    }
    return (
      allSnapshots.find(
        (s) =>
          s.effectiveFrom <= saleDate &&
          (s.effectiveTo === null || s.effectiveTo > saleDate),
      ) ?? tier4
    );
  }

  // 4. Exact Capital Transactions (Investment Tracker)
  await prisma.capitalTransaction.createMany({
    data: [
      // Tour De Swat
      {
        date: new Date("2025-09-22T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.LEGACY_INVESTMENT,
        amountPkr: new Prisma.Decimal("150000.00"),
        purpose: "Previous Investment",
      },
      {
        date: new Date("2025-09-23T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.LEGACY_INVESTMENT,
        amountPkr: new Prisma.Decimal("72160.00"),
        purpose: "Previous Investment",
      },
      {
        date: new Date("2025-09-24T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.LEGACY_INVESTMENT,
        amountPkr: new Prisma.Decimal("13000.00"),
        purpose: "Previous Investment",
      },
      {
        date: new Date("2026-05-11T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.LEGACY_WITHDRAWAL,
        amountPkr: new Prisma.Decimal("35160.00"),
        purpose: "Previous Amount withdraw",
      },
      {
        date: new Date("2026-08-04T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.LEGACY_WITHDRAWAL,
        amountPkr: new Prisma.Decimal("96000.00"),
        purpose: "Previous Amount withdraw",
      },
      {
        date: new Date("2026-08-05T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.LEGACY_LOSS,
        amountPkr: new Prisma.Decimal("104000.00"),
        purpose: "Previous Loss",
        remarks: "Loss by Tour De Swat",
      },
      {
        date: new Date("2026-08-13T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("450000.00"),
        purpose: "Investment",
        remarks: "Initial Investment by Tour De Swat",
      },
      {
        date: new Date("2026-10-11T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.WITHDRAWAL,
        amountPkr: new Prisma.Decimal("10000.00"),
        purpose: "Withdraw",
      },
      {
        date: new Date("2026-11-23T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.WITHDRAWAL,
        amountPkr: new Prisma.Decimal("3750.00"),
        purpose: "Withdraw",
        remarks: "For 5kg Walnuts",
      },
      // Zahidullah Khan
      {
        date: new Date("2026-09-17T00:00:00.000Z"),
        shareholderId: zahidullah.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("150000.00"),
        purpose: "Investment",
        remarks: "Initial Investment by Zahidullah Khan",
      },
      // Kamil Mother
      {
        date: new Date("2026-10-19T00:00:00.000Z"),
        shareholderId: kamilMother.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("200000.00"),
        purpose: "Investment",
        remarks: "Initial Investment by Kamil Mother",
      },
      {
        date: new Date("2026-11-04T00:00:00.000Z"),
        shareholderId: kamilMother.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("50000.00"),
        purpose: "Investment",
        remarks: "Another Investment by Kamil Mother",
      },
      {
        date: new Date("2026-11-17T00:00:00.000Z"),
        shareholderId: kamilMother.id,
        type: CapitalTransactionType.WITHDRAWAL,
        amountPkr: new Prisma.Decimal("7000.00"),
        purpose: "Withdraw",
      },
      // Malak Computers (Owner)
      {
        date: new Date("2026-08-01T00:00:00.000Z"),
        shareholderId: owner.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("192564.00"),
        purpose: "Owner Capital Contribution",
        remarks: "Owner capital invested above PKR 850,000 external investor pool",
      },
    ],
  });

  // 5. Insert all 44 Inventory Batches (MC-26-001 through MC-26-044) & linked Sales
  for (const row of ACTUAL_BATCHES) {
    const purchaseDate = new Date(`${row.purchaseDate}T00:00:00.000Z`);
    const costs = computeBatchCosts({
      quantityPurchased: row.quantityPurchased,
      basePricePkr: row.basePricePkr,
      chinaDeliveryPkr: row.chinaDeliveryPkr ?? "0",
      internationalDeliveryPkr: row.internationalDeliveryPkr ?? "0",
      pakistanDeliveryPkr: row.pakistanDeliveryPkr ?? "0",
      otherExpensePkr: row.otherExpensePkr ?? "0",
    });

    if (
      !costs.totalBatchCostPkr.equals(new Prisma.Decimal(row.expectedTotalCost))
    ) {
      throw new Error(
        `Batch ${row.batchCode} cost mismatch: computed ${costs.totalBatchCostPkr} vs expected ${row.expectedTotalCost}`,
      );
    }

    const quantityRemaining = row.sale
      ? row.quantityPurchased - row.sale.quantitySold
      : row.quantityPurchased;

    const batch = await prisma.inventoryBatch.create({
      data: {
        batchCode: row.batchCode,
        purchaseDate,
        arrivedAt:
          row.status === "PURCHASED_IN_TRANSIT" ? null : purchaseDate,
        supplier: row.supplier,
        productName: row.productName,
        category: row.category,
        quantityPurchased: row.quantityPurchased,
        quantityRemaining,
        unitPriceCny: row.unitPriceCny
          ? new Prisma.Decimal(row.unitPriceCny)
          : null,
        exchangeRate: null,
        basePricePkr: costs.basePricePkr,
        chinaDeliveryPkr: costs.chinaDeliveryPkr,
        internationalDeliveryPkr: costs.internationalDeliveryPkr,
        pakistanDeliveryPkr: costs.pakistanDeliveryPkr,
        otherExpensePkr: costs.otherExpensePkr,
        totalBatchCostPkr: costs.totalBatchCostPkr,
        unitLandedCostPkr: costs.unitLandedCostPkr,
        status: row.status,
        remarks: row.remarks ?? null,
      },
    });

    if (row.sale) {
      const saleDateObj = new Date(`${row.sale.saleDate}T12:00:00.000Z`);
      const financials = computeSaleFinancials({
        unitLandedCostPkr: batch.unitLandedCostPkr,
        quantitySold: row.sale.quantitySold,
        sellingPriceTotalPkr: row.sale.sellingPriceTotalPkr,
        customerDeliveryPkr: "0",
      });

      if (
        !financials.netProfitPkr.equals(
          new Prisma.Decimal(row.sale.expectedNetProfit),
        )
      ) {
        throw new Error(
          `Sale ${row.batchCode} profit mismatch: computed ${financials.netProfitPkr} vs expected ${row.sale.expectedNetProfit}`,
        );
      }

      const paymentStatus: PaymentStatus = derivePaymentStatus(
        financials.sellingPriceTotalPkr,
        row.sale.amountReceivedPkr,
      );

      const snapshot = resolveSnapshot(saleDateObj, row.sale.tierOverride);
      const allocatedRows = allocateProfitAcrossShareholders(
        financials.netProfitPkr,
        snapshot.allocations.map((a) => ({
          shareholderId: a.shareholderId,
          percentage: a.percentage,
          isOwner: a.shareholder.isOwner,
        })),
      );

      await prisma.sale.create({
        data: {
          saleDate: saleDateObj,
          inventoryBatchId: batch.id,
          quantitySold: row.sale.quantitySold,
          cogsPkr: financials.cogsPkr,
          sellingPriceTotalPkr: financials.sellingPriceTotalPkr,
          customerDeliveryPkr: financials.customerDeliveryPkr,
          netProfitPkr: financials.netProfitPkr,
          profitMarginPercent: financials.profitMarginPercent,
          amountReceivedPkr: toDecimal(row.sale.amountReceivedPkr),
          paymentStatus,
          paymentMethod: row.sale.paymentMethod,
          customerName: row.sale.customerName,
          shopName: row.sale.shopName ?? null,
          customerPhone: row.sale.customerPhone,
          customerCity: row.sale.customerCity,
          remarks: row.sale.remarks ?? null,
          profitAllocations: {
            create: allocatedRows.map((a) => ({
              shareholderId: a.shareholderId,
              equityPercent: a.equityPercent,
              profitAmountPkr: a.profitAmountPkr,
            })),
          },
        },
      });
    }
  }

  // 6. Zero Indirect Expenses (clean actual baseline)
  // 7. Initial Audit Log
  await prisma.auditLog.create({
    data: {
      userId: adminUser.id,
      action: "PRODUCTION_SEED_RESET",
      entityType: "System",
      details: {
        batchesCreated: ACTUAL_BATCHES.length,
        salesCreated: ACTUAL_BATCHES.filter((b) => Boolean(b.sale)).length,
        indirectExpensesCreated: 0,
        snapshotsCreated: 4,
        shareholdersCreated: 4,
      },
    },
  });

  console.log("Exact production seed completed successfully (0 indirect expenses)!");
}

export async function verifyReconciliation() {
  const [shareholders, capitalTxs, saleAllocs, sales, batches] =
    await Promise.all([
      prisma.shareholder.findMany({ orderBy: { joinedDate: "asc" } }),
      prisma.capitalTransaction.findMany(),
      prisma.saleProfitAllocation.findMany(),
      prisma.sale.findMany(),
      prisma.inventoryBatch.findMany(),
    ]);

  let soldRevenue = new Prisma.Decimal(0);
  let soldCogs = new Prisma.Decimal(0);
  let realizedProfit = new Prisma.Decimal(0);
  for (const s of sales) {
    soldRevenue = soldRevenue.plus(s.sellingPriceTotalPkr);
    soldCogs = soldCogs.plus(s.cogsPkr);
    realizedProfit = realizedProfit.plus(s.netProfitPkr);
  }

  let inStockVal = new Prisma.Decimal(0);
  let inTransitVal = new Prisma.Decimal(0);
  for (const b of batches) {
    if (b.quantityRemaining > 0) {
      const val = b.unitLandedCostPkr.mul(b.quantityRemaining);
      if (b.status === "PURCHASED_IN_TRANSIT") inTransitVal = inTransitVal.plus(val);
      else inStockVal = inStockVal.plus(val);
    }
  }

  const investorSummary = shareholders.map((sh) => {
    const invested = capitalTxs
      .filter((t) => t.shareholderId === sh.id && t.type === "INVESTMENT")
      .reduce((acc, t) => acc.plus(t.amountPkr), new Prisma.Decimal(0));
    const withdrawn = capitalTxs
      .filter((t) => t.shareholderId === sh.id && t.type === "WITHDRAWAL")
      .reduce((acc, t) => acc.plus(t.amountPkr), new Prisma.Decimal(0));
    const netProfit = saleAllocs
      .filter((a) => a.shareholderId === sh.id)
      .reduce((acc, a) => acc.plus(a.profitAmountPkr), new Prisma.Decimal(0));
    const available = netProfit.minus(withdrawn);
    return {
      name: sh.name,
      invested: invested.toFixed(2),
      withdrawn: withdrawn.toFixed(2),
      netProfit: netProfit.toFixed(2),
      available: available.toFixed(2),
    };
  });

  const report = {
    soldRevenue: soldRevenue.toFixed(2),
    soldCogs: soldCogs.toFixed(2),
    realizedProfit: realizedProfit.toFixed(2),
    inStockVal: inStockVal.toFixed(2),
    inTransitVal: inTransitVal.toFixed(2),
    investors: investorSummary,
  };
  console.log("RECONCILIATION_REPORT:", JSON.stringify(report));
  return report;
}

const isDirectExecution = process.argv[1]
  ?.replace(/\\/g, "/")
  .endsWith("prisma/seed.ts");

if (isDirectExecution) {
  seedDatabase()
    .then(() => verifyReconciliation())
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
