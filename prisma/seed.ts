try {
  process.loadEnvFile?.();
} catch {
  // .env not present (e.g. environment variables already injected)
}
import bcrypt from "bcryptjs";
import {
  BatchStatus,
  CapitalTransactionType,
  IndirectExpenseCategory,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  PrismaClient,
  ProductCategory,
  ShareholderStatus,
  UserRole,
} from "@prisma/client";
import {
  allocateIndirectExpenseAcrossShareholders,
  allocateProfitAcrossShareholders,
  computeBatchCosts,
  computeSaleFinancials,
  derivePaymentStatus,
  toDecimal,
} from "../src/lib/calculations";

export const seedPrisma = new PrismaClient();
const prisma = seedPrisma;

interface SeedBatchDef {
  batchCode: string;
  purchaseDate: string;
  arrivedAt?: string;
  supplier: string;
  productName: string;
  category: ProductCategory;
  quantityPurchased: number;
  unitPriceCny?: string;
  exchangeRate?: string;
  basePricePkr?: string;
  chinaDeliveryPkr: string;
  internationalDeliveryPkr: string;
  pakistanDeliveryPkr: string;
  otherExpensePkr: string;
  status: BatchStatus;
  remarks?: string;
}

const BATCH_TEMPLATES: Array<Omit<SeedBatchDef, "batchCode">> = [
  {
    purchaseDate: "2026-08-03",
    arrivedAt: "2026-08-12",
    supplier: "China (Shenzhen Huaqiangbei)",
    productName: "NVIDIA RTX 3070 Ti 8GB Colorful iGame Ultra",
    category: "GRAPHIC_CARD",
    quantityPurchased: 3,
    unitPriceCny: "2150.00",
    exchangeRate: "38.5000",
    chinaDeliveryPkr: "1800",
    internationalDeliveryPkr: "13500",
    pakistanDeliveryPkr: "2400",
    otherExpensePkr: "1200",
    status: "SOLD_OUT",
    remarks: "Opening August GPU batch",
  },
  {
    purchaseDate: "2026-08-05",
    arrivedAt: "2026-08-14",
    supplier: "China (Guangzhou Direct)",
    productName: "AMD Ryzen 5 5600 Tray (New)",
    category: "PROCESSOR",
    quantityPurchased: 8,
    unitPriceCny: "520.00",
    exchangeRate: "38.5000",
    chinaDeliveryPkr: "1200",
    internationalDeliveryPkr: "6400",
    pakistanDeliveryPkr: "1500",
    otherExpensePkr: "500",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-08-08",
    arrivedAt: "2026-08-17",
    supplier: "China (Shenzhen Direct)",
    productName: "MSI B550M Pro-VDH WiFi Motherboard",
    category: "MOTHERBOARD",
    quantityPurchased: 5,
    unitPriceCny: "560.00",
    exchangeRate: "38.6000",
    chinaDeliveryPkr: "1500",
    internationalDeliveryPkr: "9500",
    pakistanDeliveryPkr: "1800",
    otherExpensePkr: "600",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-08-11",
    arrivedAt: "2026-08-20",
    supplier: "China (Taobao Supplier)",
    productName: "Corsair Vengeance LPX 16GB (2x8GB) DDR4 3200MHz",
    category: "RAM",
    quantityPurchased: 10,
    unitPriceCny: "195.00",
    exchangeRate: "38.6000",
    chinaDeliveryPkr: "900",
    internationalDeliveryPkr: "4200",
    pakistanDeliveryPkr: "1100",
    otherExpensePkr: "400",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-08-14",
    arrivedAt: "2026-08-22",
    supplier: "Kashifa Maza",
    productName: "Samsung 980 Pro 1TB NVMe Gen4 SSD",
    category: "STORAGE",
    quantityPurchased: 6,
    basePricePkr: "129000",
    chinaDeliveryPkr: "0",
    internationalDeliveryPkr: "0",
    pakistanDeliveryPkr: "1800",
    otherExpensePkr: "500",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-08-17",
    arrivedAt: "2026-08-26",
    supplier: "China (Shenzhen Direct)",
    productName: "Thermalright Peerless Assassin 120 SE ARGB",
    category: "COOLING",
    quantityPurchased: 8,
    unitPriceCny: "165.00",
    exchangeRate: "38.7000",
    chinaDeliveryPkr: "1100",
    internationalDeliveryPkr: "7800",
    pakistanDeliveryPkr: "1600",
    otherExpensePkr: "500",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-08-20",
    arrivedAt: "2026-08-29",
    supplier: "China (Guangzhou Direct)",
    productName: "DeepCool PK650D 650W 80+ Bronze PSU",
    category: "PSU",
    quantityPurchased: 6,
    unitPriceCny: "245.00",
    exchangeRate: "38.7000",
    chinaDeliveryPkr: "1400",
    internationalDeliveryPkr: "10500",
    pakistanDeliveryPkr: "2100",
    otherExpensePkr: "600",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-08-24",
    arrivedAt: "2026-09-02",
    supplier: "Kashifa Maza",
    productName: "Lian Li Lancool 216 Mesh ARGB Case",
    category: "CASE",
    quantityPurchased: 4,
    basePricePkr: "104000",
    chinaDeliveryPkr: "0",
    internationalDeliveryPkr: "0",
    pakistanDeliveryPkr: "3200",
    otherExpensePkr: "800",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-08-27",
    arrivedAt: "2026-09-05",
    supplier: "China (1688 Wholesale)",
    productName: "AsiaHorse ARGB 24-Pin & 8-Pin Extension Cable Kit",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 10,
    unitPriceCny: "78.00",
    exchangeRate: "38.7500",
    chinaDeliveryPkr: "650",
    internationalDeliveryPkr: "3400",
    pakistanDeliveryPkr: "900",
    otherExpensePkr: "350",
    status: "PARTIALLY_SOLD",
    remarks: "10x ARGB extension cables; partial stock active",
  },
  {
    purchaseDate: "2026-09-01",
    arrivedAt: "2026-09-10",
    supplier: "China (Shenzhen Direct)",
    productName: "AMD Radeon RX 6700 XT 12GB Sapphire Pulse",
    category: "GRAPHIC_CARD",
    quantityPurchased: 4,
    unitPriceCny: "1620.00",
    exchangeRate: "38.8000",
    chinaDeliveryPkr: "1900",
    internationalDeliveryPkr: "16000",
    pakistanDeliveryPkr: "2600",
    otherExpensePkr: "1200",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-09-04",
    arrivedAt: "2026-09-13",
    supplier: "China (Guangzhou Direct)",
    productName: "Intel Core i5-13400F Tray",
    category: "PROCESSOR",
    quantityPurchased: 6,
    unitPriceCny: "890.00",
    exchangeRate: "38.8000",
    chinaDeliveryPkr: "1100",
    internationalDeliveryPkr: "5400",
    pakistanDeliveryPkr: "1400",
    otherExpensePkr: "500",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-09-07",
    arrivedAt: "2026-09-16",
    supplier: "China (Shenzhen Direct)",
    productName: "ASUS TUF Gaming B760M-Plus WiFi D5",
    category: "MOTHERBOARD",
    quantityPurchased: 4,
    unitPriceCny: "830.00",
    exchangeRate: "38.8500",
    chinaDeliveryPkr: "1400",
    internationalDeliveryPkr: "8200",
    pakistanDeliveryPkr: "1800",
    otherExpensePkr: "600",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-09-10",
    arrivedAt: "2026-09-19",
    supplier: "China (Taobao Supplier)",
    productName: "G.Skill Trident Z5 RGB 32GB (2x16GB) DDR5 6000MHz",
    category: "RAM",
    quantityPurchased: 6,
    unitPriceCny: "590.00",
    exchangeRate: "38.8500",
    chinaDeliveryPkr: "1000",
    internationalDeliveryPkr: "4500",
    pakistanDeliveryPkr: "1200",
    otherExpensePkr: "400",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-09-13",
    arrivedAt: "2026-09-22",
    supplier: "China (Shenzhen Direct)",
    productName: "WD Black SN850X 2TB NVMe Gen4 SSD",
    category: "STORAGE",
    quantityPurchased: 4,
    unitPriceCny: "760.00",
    exchangeRate: "38.9000",
    chinaDeliveryPkr: "800",
    internationalDeliveryPkr: "3600",
    pakistanDeliveryPkr: "1000",
    otherExpensePkr: "400",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-09-17",
    arrivedAt: "2026-09-26",
    supplier: "China (Shenzhen Huaqiangbei)",
    productName: "NVIDIA RTX 4070 Super 12GB Galax EX Gamer",
    category: "GRAPHIC_CARD",
    quantityPurchased: 3,
    unitPriceCny: "3980.00",
    exchangeRate: "38.9000",
    chinaDeliveryPkr: "2100",
    internationalDeliveryPkr: "16500",
    pakistanDeliveryPkr: "2800",
    otherExpensePkr: "1500",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-09-19",
    arrivedAt: "2026-09-28",
    supplier: "China (Guangzhou Direct)",
    productName: "DeepCool LS720 360mm ARGB Liquid Cooler",
    category: "COOLING",
    quantityPurchased: 4,
    unitPriceCny: "470.00",
    exchangeRate: "38.9000",
    chinaDeliveryPkr: "1400",
    internationalDeliveryPkr: "8900",
    pakistanDeliveryPkr: "1900",
    otherExpensePkr: "500",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-09-21",
    arrivedAt: "2026-09-30",
    supplier: "Kashifa Maza",
    productName: "Corsair RM850e 850W 80+ Gold ATX 3.0 PSU",
    category: "PSU",
    quantityPurchased: 5,
    basePricePkr: "155000",
    chinaDeliveryPkr: "0",
    internationalDeliveryPkr: "0",
    pakistanDeliveryPkr: "2200",
    otherExpensePkr: "600",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-09-24",
    arrivedAt: "2026-10-03",
    supplier: "China (1688 Wholesale)",
    productName: "Thermal Grizzly Kryonaut 5.5g + PTM7950 Pad Bundle",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 15,
    unitPriceCny: "52.00",
    exchangeRate: "38.9500",
    chinaDeliveryPkr: "550",
    internationalDeliveryPkr: "2200",
    pakistanDeliveryPkr: "750",
    otherExpensePkr: "250",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-09-26",
    arrivedAt: "2026-10-05",
    supplier: "China (Shenzhen Direct)",
    productName: "MSI MAG B650M Mortar WiFi AM5",
    category: "MOTHERBOARD",
    quantityPurchased: 4,
    unitPriceCny: "980.00",
    exchangeRate: "38.9500",
    chinaDeliveryPkr: "1400",
    internationalDeliveryPkr: "8400",
    pakistanDeliveryPkr: "1800",
    otherExpensePkr: "500",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-09-28",
    arrivedAt: "2026-10-07",
    supplier: "China (Guangzhou Direct)",
    productName: "AMD Ryzen 7 7700X Boxed",
    category: "PROCESSOR",
    quantityPurchased: 4,
    unitPriceCny: "1420.00",
    exchangeRate: "39.0000",
    chinaDeliveryPkr: "1200",
    internationalDeliveryPkr: "5800",
    pakistanDeliveryPkr: "1500",
    otherExpensePkr: "500",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-09-30",
    arrivedAt: "2026-10-09",
    supplier: "Kashifa Maza",
    productName: "NZXT H6 Flow Dual-Chamber ATX Case",
    category: "CASE",
    quantityPurchased: 3,
    basePricePkr: "88500",
    chinaDeliveryPkr: "0",
    internationalDeliveryPkr: "0",
    pakistanDeliveryPkr: "2700",
    otherExpensePkr: "600",
    status: "IN_STOCK",
    remarks: "Aging stock >30 days in warehouse",
  },
  {
    purchaseDate: "2026-10-02",
    arrivedAt: "2026-10-11",
    supplier: "China (Shenzhen Direct)",
    productName: "NVIDIA RTX 3080 10GB EVGA FTW3 Ultra (Grade A)",
    category: "GRAPHIC_CARD",
    quantityPurchased: 3,
    unitPriceCny: "2480.00",
    exchangeRate: "39.0000",
    chinaDeliveryPkr: "1900",
    internationalDeliveryPkr: "14500",
    pakistanDeliveryPkr: "2500",
    otherExpensePkr: "1200",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-10-05",
    arrivedAt: "2026-10-14",
    supplier: "China (Taobao Supplier)",
    productName: "XPG Lancer Blade RGB 32GB (2x16GB) DDR5 6000MHz CL30",
    category: "RAM",
    quantityPurchased: 6,
    unitPriceCny: "565.00",
    exchangeRate: "39.0000",
    chinaDeliveryPkr: "1000",
    internationalDeliveryPkr: "4400",
    pakistanDeliveryPkr: "1200",
    otherExpensePkr: "400",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-10-08",
    arrivedAt: "2026-10-16",
    supplier: "China (Shenzhen Direct)",
    productName: "Kingston KC3000 1TB PCIe 4.0 NVMe SSD",
    category: "STORAGE",
    quantityPurchased: 8,
    unitPriceCny: "395.00",
    exchangeRate: "39.0500",
    chinaDeliveryPkr: "950",
    internationalDeliveryPkr: "3900",
    pakistanDeliveryPkr: "1100",
    otherExpensePkr: "400",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-10-10",
    arrivedAt: "2026-10-19",
    supplier: "China (Guangzhou Direct)",
    productName: "Arctic Liquid Freezer III 240 A-RGB Black",
    category: "COOLING",
    quantityPurchased: 5,
    unitPriceCny: "430.00",
    exchangeRate: "39.0500",
    chinaDeliveryPkr: "1300",
    internationalDeliveryPkr: "7900",
    pakistanDeliveryPkr: "1700",
    otherExpensePkr: "500",
    status: "IN_STOCK",
    remarks: "Aging stock >30 days",
  },
  {
    purchaseDate: "2026-10-12",
    arrivedAt: "2026-10-21",
    supplier: "China (Shenzhen Direct)",
    productName: "AMD Ryzen 7 7800X3D Tray",
    category: "PROCESSOR",
    quantityPurchased: 3,
    unitPriceCny: "2120.00",
    exchangeRate: "39.0500",
    chinaDeliveryPkr: "1200",
    internationalDeliveryPkr: "5200",
    pakistanDeliveryPkr: "1500",
    otherExpensePkr: "600",
    status: "SOLD_OUT",
  },
  {
    purchaseDate: "2026-10-15",
    arrivedAt: "2026-10-24",
    supplier: "China (Shenzhen Huaqiangbei)",
    productName: "ASUS ROG Strix RTX 4070 Ti Super 16GB OC",
    category: "GRAPHIC_CARD",
    quantityPurchased: 2,
    unitPriceCny: "5650.00",
    exchangeRate: "39.1000",
    chinaDeliveryPkr: "2200",
    internationalDeliveryPkr: "15000",
    pakistanDeliveryPkr: "2800",
    otherExpensePkr: "1400",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-10-18",
    arrivedAt: "2026-10-27",
    supplier: "Kashifa Maza",
    productName: "MSI MPG A850G PCIE5 850W 80+ Gold PSU",
    category: "PSU",
    quantityPurchased: 4,
    basePricePkr: "136000",
    chinaDeliveryPkr: "0",
    internationalDeliveryPkr: "0",
    pakistanDeliveryPkr: "1900",
    otherExpensePkr: "500",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-10-19",
    arrivedAt: "2026-10-28",
    supplier: "China (Shenzhen Direct)",
    productName: "Gigabyte B650 Aorus Elite AX + Ryzen 5 7600X + 32GB DDR5 Combo",
    category: "COMBO",
    quantityPurchased: 2,
    unitPriceCny: "2650.00",
    exchangeRate: "39.1000",
    chinaDeliveryPkr: "1600",
    internationalDeliveryPkr: "9800",
    pakistanDeliveryPkr: "2100",
    otherExpensePkr: "800",
    status: "PARTIALLY_SOLD",
    remarks: "Split-capable motherboard + CPU + RAM bundle",
  },
  {
    purchaseDate: "2026-10-22",
    arrivedAt: "2026-10-31",
    supplier: "China (Shenzhen Direct)",
    productName: "Intel Core i7-14700K + Z790 Tomahawk WiFi Combo",
    category: "COMBO",
    quantityPurchased: 2,
    unitPriceCny: "3550.00",
    exchangeRate: "39.1000",
    chinaDeliveryPkr: "1700",
    internationalDeliveryPkr: "10500",
    pakistanDeliveryPkr: "2200",
    otherExpensePkr: "900",
    status: "PARTIALLY_SOLD",
    remarks: "1 combo split across two buyers",
  },
  {
    purchaseDate: "2026-10-25",
    arrivedAt: "2026-11-03",
    supplier: "China (1688 Wholesale)",
    productName: "Lian Li UNI Fan SL-Infinity 120mm (3-Pack)",
    category: "COOLING",
    quantityPurchased: 6,
    unitPriceCny: "445.00",
    exchangeRate: "39.1500",
    chinaDeliveryPkr: "1100",
    internationalDeliveryPkr: "6200",
    pakistanDeliveryPkr: "1400",
    otherExpensePkr: "450",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-10-28",
    arrivedAt: "2026-11-06",
    supplier: "China (Shenzhen Huaqiangbei)",
    productName: "NVIDIA RTX 4060 8GB MSI Ventus 2X Black OC",
    category: "GRAPHIC_CARD",
    quantityPurchased: 5,
    unitPriceCny: "2080.00",
    exchangeRate: "39.1500",
    chinaDeliveryPkr: "2000",
    internationalDeliveryPkr: "17500",
    pakistanDeliveryPkr: "2800",
    otherExpensePkr: "1100",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-10-30",
    arrivedAt: "2026-11-08",
    supplier: "China (Guangzhou Direct)",
    productName: "Lexar NM790 2TB NVMe Gen4 Heatsink",
    category: "STORAGE",
    quantityPurchased: 5,
    unitPriceCny: "640.00",
    exchangeRate: "39.1500",
    chinaDeliveryPkr: "900",
    internationalDeliveryPkr: "4100",
    pakistanDeliveryPkr: "1100",
    otherExpensePkr: "400",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-11-02",
    arrivedAt: "2026-11-11",
    supplier: "Kashifa Maza",
    productName: "Hyte Y60 Panoramic Mid-Tower Case (White)",
    category: "CASE",
    quantityPurchased: 3,
    basePricePkr: "123000",
    chinaDeliveryPkr: "0",
    internationalDeliveryPkr: "0",
    pakistanDeliveryPkr: "3000",
    otherExpensePkr: "700",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-11-05",
    arrivedAt: "2026-11-14",
    supplier: "China (Taobao Supplier)",
    productName: "Corsair Dominator Titanium 32GB (2x16GB) DDR5 6400MHz",
    category: "RAM",
    quantityPurchased: 4,
    unitPriceCny: "820.00",
    exchangeRate: "39.2000",
    chinaDeliveryPkr: "900",
    internationalDeliveryPkr: "4200",
    pakistanDeliveryPkr: "1100",
    otherExpensePkr: "400",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-11-07",
    arrivedAt: "2026-11-16",
    supplier: "China (Shenzhen Direct)",
    productName: "AMD Ryzen 9 7950X3D Tray",
    category: "PROCESSOR",
    quantityPurchased: 2,
    unitPriceCny: "3380.00",
    exchangeRate: "39.2000",
    chinaDeliveryPkr: "1200",
    internationalDeliveryPkr: "5000",
    pakistanDeliveryPkr: "1400",
    otherExpensePkr: "600",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-11-10",
    arrivedAt: "2026-11-19",
    supplier: "China (Shenzhen Direct)",
    productName: "ASRock X870 Pro RS WiFi AM5 Motherboard",
    category: "MOTHERBOARD",
    quantityPurchased: 3,
    unitPriceCny: "1290.00",
    exchangeRate: "39.2000",
    chinaDeliveryPkr: "1400",
    internationalDeliveryPkr: "7800",
    pakistanDeliveryPkr: "1700",
    otherExpensePkr: "500",
    status: "IN_STOCK",
  },
  {
    purchaseDate: "2026-11-12",
    arrivedAt: "2026-11-21",
    supplier: "China (1688 Wholesale)",
    productName: "PCIe 5.0 12VHPWR 90-Degree Sleeved Cable + GPU Support Bracket",
    category: "ACCESSORIES_OTHER",
    quantityPurchased: 12,
    unitPriceCny: "68.00",
    exchangeRate: "39.2000",
    chinaDeliveryPkr: "600",
    internationalDeliveryPkr: "2800",
    pakistanDeliveryPkr: "800",
    otherExpensePkr: "300",
    status: "PARTIALLY_SOLD",
  },
  {
    purchaseDate: "2026-11-15",
    arrivedAt: "2026-11-24",
    supplier: "China (Shenzhen Huaqiangbei)",
    productName: "Sapphire Nitro+ RX 7800 XT 16GB",
    category: "GRAPHIC_CARD",
    quantityPurchased: 3,
    unitPriceCny: "3450.00",
    exchangeRate: "39.2000",
    chinaDeliveryPkr: "2100",
    internationalDeliveryPkr: "16200",
    pakistanDeliveryPkr: "2600",
    otherExpensePkr: "1200",
    status: "IN_STOCK",
  },
  {
    purchaseDate: "2026-11-17",
    arrivedAt: "2026-11-25",
    supplier: "Kashifa Maza",
    productName: "Seasonic Focus GX-1000 1000W 80+ Gold ATX 3.0",
    category: "PSU",
    quantityPurchased: 3,
    basePricePkr: "147000",
    chinaDeliveryPkr: "0",
    internationalDeliveryPkr: "0",
    pakistanDeliveryPkr: "1800",
    otherExpensePkr: "400",
    status: "IN_STOCK",
  },
  {
    purchaseDate: "2026-11-20",
    supplier: "China (Shenzhen Direct)",
    productName: "NVIDIA RTX 4080 Super 16GB Zotac Trinity Black",
    category: "GRAPHIC_CARD",
    quantityPurchased: 2,
    unitPriceCny: "7150.00",
    exchangeRate: "39.2500",
    chinaDeliveryPkr: "2400",
    internationalDeliveryPkr: "15500",
    pakistanDeliveryPkr: "2800",
    otherExpensePkr: "1500",
    status: "PURCHASED_IN_TRANSIT",
    remarks: "Air cargo via Shenzhen forwarder, ETA early Dec",
  },
  {
    purchaseDate: "2026-11-22",
    supplier: "China (Guangzhou Direct)",
    productName: "AMD Ryzen 7 9800X3D Boxed",
    category: "PROCESSOR",
    quantityPurchased: 4,
    unitPriceCny: "3280.00",
    exchangeRate: "39.2500",
    chinaDeliveryPkr: "1500",
    internationalDeliveryPkr: "6500",
    pakistanDeliveryPkr: "1600",
    otherExpensePkr: "700",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    purchaseDate: "2026-11-25",
    supplier: "China (Taobao Supplier)",
    productName: "Crucial T700 2TB Gen5 NVMe SSD",
    category: "STORAGE",
    quantityPurchased: 4,
    unitPriceCny: "1120.00",
    exchangeRate: "39.2500",
    chinaDeliveryPkr: "900",
    internationalDeliveryPkr: "4000",
    pakistanDeliveryPkr: "1000",
    otherExpensePkr: "400",
    status: "PURCHASED_IN_TRANSIT",
  },
  {
    purchaseDate: "2026-11-27",
    supplier: "China (1688 Wholesale)",
    productName: "NZXT Kraken Elite 360 RGB AIO Cooler",
    category: "COOLING",
    quantityPurchased: 3,
    unitPriceCny: "1390.00",
    exchangeRate: "39.2500",
    chinaDeliveryPkr: "1400",
    internationalDeliveryPkr: "8200",
    pakistanDeliveryPkr: "1700",
    otherExpensePkr: "500",
    status: "PURCHASED_IN_TRANSIT",
  },
];

export async function seedDatabase() {
  console.log("Seeding Malak Computers database...");

  // Clear existing data in dependency order for idempotent re-seeding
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
      name: "Malak Computers (Owner)",
      isOwner: true,
      status: ShareholderStatus.ACTIVE,
      joinedDate: new Date("2026-08-01T00:00:00.000Z"),
      notes: "Founding owner — Malak Anas Khan",
    },
  });

  const tourDeSwat = await prisma.shareholder.create({
    data: {
      name: "Tour De Swat",
      isOwner: false,
      status: ShareholderStatus.ACTIVE,
      joinedDate: new Date("2026-08-01T00:00:00.000Z"),
      notes: "Initial seed equity partner (PKR 450,000)",
    },
  });

  const zahidullah = await prisma.shareholder.create({
    data: {
      name: "Zahidullah Khan",
      isOwner: false,
      status: ShareholderStatus.ACTIVE,
      joinedDate: new Date("2026-09-17T00:00:00.000Z"),
      notes: "Joined Sep 17, 2026 (PKR 150,000)",
    },
  });

  const kamilMother = await prisma.shareholder.create({
    data: {
      name: "Kamil Mother",
      isOwner: false,
      status: ShareholderStatus.ACTIVE,
      joinedDate: new Date("2026-10-19T00:00:00.000Z"),
      notes: "Joined Oct 19, 2026 (PKR 250,000)",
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

  // 3. Create Historical Equity Timeline (Half-open intervals [effectiveFrom, effectiveTo))
  const snapshot1 = await prisma.equitySnapshot.create({
    data: {
      effectiveFrom: new Date("2026-08-01T00:00:00.000Z"),
      effectiveTo: new Date("2026-09-17T00:00:00.000Z"),
      note: "Phase 1: Founding split (2026-08-01 to 2026-09-16)",
      allocations: {
        create: [
          { shareholderId: tourDeSwat.id, percentage: new Prisma.Decimal("15.00") },
          { shareholderId: owner.id, percentage: new Prisma.Decimal("85.00") },
        ],
      },
    },
    include: { allocations: { include: { shareholder: true } } },
  });

  const snapshot2 = await prisma.equitySnapshot.create({
    data: {
      effectiveFrom: new Date("2026-09-17T00:00:00.000Z"),
      effectiveTo: new Date("2026-10-19T00:00:00.000Z"),
      note: "Phase 2: Zahidullah Khan onboarded (2026-09-17 to 2026-10-18)",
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

  const snapshot3 = await prisma.equitySnapshot.create({
    data: {
      effectiveFrom: new Date("2026-10-19T00:00:00.000Z"),
      effectiveTo: null,
      note: "Phase 3 (Current): Kamil Mother onboarded (2026-10-19 onward)",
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

  const snapshots = [snapshot1, snapshot2, snapshot3];

  function resolveSnapshot(saleDate: Date) {
    return (
      snapshots.find(
        (s) =>
          s.effectiveFrom <= saleDate &&
          (s.effectiveTo === null || s.effectiveTo > saleDate),
      ) ?? snapshot3
    );
  }

  // 4. Capital Transactions
  await prisma.capitalTransaction.createMany({
    data: [
      {
        date: new Date("2026-08-01T00:00:00.000Z"),
        shareholderId: owner.id,
        type: CapitalTransactionType.LEGACY_INVESTMENT,
        amountPkr: new Prisma.Decimal("1850000.00"),
        purpose: "Opening working capital & China procurement reserve",
      },
      {
        date: new Date("2026-08-01T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("450000.00"),
        purpose: "Founding equity capital injection (15% initial / 12% diluted)",
      },
      {
        date: new Date("2026-09-05T00:00:00.000Z"),
        shareholderId: owner.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("650000.00"),
        purpose: "September GPU & Ryzen restock expansion",
      },
      {
        date: new Date("2026-09-17T00:00:00.000Z"),
        shareholderId: zahidullah.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("150000.00"),
        purpose: "4% equity capital buy-in",
      },
      {
        date: new Date("2026-10-19T00:00:00.000Z"),
        shareholderId: kamilMother.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("250000.00"),
        purpose: "5% equity capital buy-in",
      },
      {
        date: new Date("2026-10-20T00:00:00.000Z"),
        shareholderId: owner.id,
        type: CapitalTransactionType.INVESTMENT,
        amountPkr: new Prisma.Decimal("450000.00"),
        purpose: "Q4 high-end RTX 4070 Ti Super / 4080S import tranche",
      },
      {
        date: new Date("2026-10-01T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.WITHDRAWAL,
        amountPkr: new Prisma.Decimal("25000.00"),
        purpose: "September profit payout via Raast",
      },
      {
        date: new Date("2026-10-15T00:00:00.000Z"),
        shareholderId: owner.id,
        type: CapitalTransactionType.WITHDRAWAL,
        amountPkr: new Prisma.Decimal("180000.00"),
        purpose: "Owner monthly draw",
      },
      {
        date: new Date("2026-11-05T00:00:00.000Z"),
        shareholderId: zahidullah.id,
        type: CapitalTransactionType.WITHDRAWAL,
        amountPkr: new Prisma.Decimal("9000.00"),
        purpose: "October profit payout",
      },
      {
        date: new Date("2026-11-10T00:00:00.000Z"),
        shareholderId: tourDeSwat.id,
        type: CapitalTransactionType.WITHDRAWAL,
        amountPkr: new Prisma.Decimal("20000.00"),
        purpose: "October profit distribution",
      },
    ],
  });

  // 5. Create Inventory Batches MC-26-001 through MC-26-044
  const batchesByCode = new Map<
    string,
    Awaited<ReturnType<typeof prisma.inventoryBatch.create>>
  >();

  for (let i = 0; i < BATCH_TEMPLATES.length; i++) {
    const def = BATCH_TEMPLATES[i];
    const batchCode = `MC-26-${String(i + 1).padStart(3, "0")}`;
    const costs = computeBatchCosts({
      quantityPurchased: def.quantityPurchased,
      unitPriceCny: def.unitPriceCny,
      exchangeRate: def.exchangeRate,
      basePricePkr: def.basePricePkr,
      chinaDeliveryPkr: def.chinaDeliveryPkr,
      internationalDeliveryPkr: def.internationalDeliveryPkr,
      pakistanDeliveryPkr: def.pakistanDeliveryPkr,
      otherExpensePkr: def.otherExpensePkr,
    });

    const batch = await prisma.inventoryBatch.create({
      data: {
        batchCode,
        purchaseDate: new Date(`${def.purchaseDate}T00:00:00.000Z`),
        arrivedAt: def.arrivedAt
          ? new Date(`${def.arrivedAt}T00:00:00.000Z`)
          : null,
        supplier: def.supplier,
        productName: def.productName,
        category: def.category,
        quantityPurchased: def.quantityPurchased,
        quantityRemaining: def.quantityPurchased,
        unitPriceCny: def.unitPriceCny
          ? new Prisma.Decimal(def.unitPriceCny)
          : null,
        exchangeRate: def.exchangeRate
          ? new Prisma.Decimal(def.exchangeRate)
          : null,
        basePricePkr: costs.basePricePkr,
        chinaDeliveryPkr: costs.chinaDeliveryPkr,
        internationalDeliveryPkr: costs.internationalDeliveryPkr,
        pakistanDeliveryPkr: costs.pakistanDeliveryPkr,
        otherExpensePkr: costs.otherExpensePkr,
        totalBatchCostPkr: costs.totalBatchCostPkr,
        unitLandedCostPkr: costs.unitLandedCostPkr,
        status: def.status,
        remarks: def.remarks ?? null,
      },
    });
    batchesByCode.set(batchCode, batch);
  }

  // 6. Helper to record a seed sale & update batch quantityRemaining + SaleProfitAllocation
  async function seedSale(params: {
    batchCode: string;
    saleDate: string;
    quantitySold: number;
    sellingPriceTotalPkr: string;
    customerDeliveryPkr: string;
    amountReceivedPkr: string;
    paymentMethod: PaymentMethod;
    customerName: string;
    shopName?: string;
    customerPhone: string;
    customerCity: string;
    itemDescriptionOverride?: string;
    isSplitComponent?: boolean;
    cogsOverridePkr?: string;
    remarks?: string;
  }) {
    const batch = batchesByCode.get(params.batchCode);
    if (!batch) throw new Error(`Missing batch ${params.batchCode}`);

    const saleDateObj = new Date(`${params.saleDate}T12:00:00.000Z`);
    const financials = computeSaleFinancials({
      unitLandedCostPkr: batch.unitLandedCostPkr,
      quantitySold: params.quantitySold,
      sellingPriceTotalPkr: params.sellingPriceTotalPkr,
      customerDeliveryPkr: params.customerDeliveryPkr,
      cogsOverridePkr: params.cogsOverridePkr,
    });
    const paymentStatus: PaymentStatus = derivePaymentStatus(
      financials.sellingPriceTotalPkr,
      params.amountReceivedPkr,
    );

    const snapshot = resolveSnapshot(saleDateObj);
    const allocatedRows = allocateProfitAcrossShareholders(
      financials.netProfitPkr,
      snapshot.allocations.map((a) => ({
        shareholderId: a.shareholderId,
        percentage: a.percentage,
        isOwner: a.shareholder.isOwner,
      })),
    );

    const createdSale = await prisma.sale.create({
      data: {
        saleDate: saleDateObj,
        inventoryBatchId: batch.id,
        itemDescriptionOverride: params.itemDescriptionOverride ?? null,
        isSplitComponent: params.isSplitComponent ?? false,
        quantitySold: params.quantitySold,
        cogsPkr: financials.cogsPkr,
        sellingPriceTotalPkr: financials.sellingPriceTotalPkr,
        customerDeliveryPkr: financials.customerDeliveryPkr,
        netProfitPkr: financials.netProfitPkr,
        profitMarginPercent: financials.profitMarginPercent,
        amountReceivedPkr: toDecimal(params.amountReceivedPkr),
        paymentStatus,
        paymentMethod: params.paymentMethod,
        customerName: params.customerName,
        shopName: params.shopName ?? null,
        customerPhone: params.customerPhone,
        customerCity: params.customerCity,
        remarks: params.remarks ?? null,
        profitAllocations: {
          create: allocatedRows.map((row) => ({
            shareholderId: row.shareholderId,
            equityPercent: row.equityPercent,
            profitAmountPkr: row.profitAmountPkr,
          })),
        },
      },
    });

    const newRemaining = batch.quantityRemaining - params.quantitySold;
    const nextStatus: BatchStatus =
      newRemaining <= 0
        ? "SOLD_OUT"
        : newRemaining < batch.quantityPurchased
          ? "PARTIALLY_SOLD"
          : batch.status;

    const updatedBatch = await prisma.inventoryBatch.update({
      where: { id: batch.id },
      data: {
        quantityRemaining: Math.max(0, newRemaining),
        status: nextStatus,
      },
    });
    batchesByCode.set(params.batchCode, updatedBatch);

    return createdSale;
  }

  // Period 1 Sales (2026-08-01 to 2026-09-16: Tour De Swat 15%, Owner 85%)
  await seedSale({
    batchCode: "MC-26-001",
    saleDate: "2026-08-14",
    quantitySold: 2,
    sellingPriceTotalPkr: "212000",
    customerDeliveryPkr: "2200",
    amountReceivedPkr: "212000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Hamza Tariq",
    shopName: "Crown Computers",
    customerPhone: "+92-300-5551021",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-001",
    saleDate: "2026-08-18",
    quantitySold: 1,
    sellingPriceTotalPkr: "107500",
    customerDeliveryPkr: "1200",
    amountReceivedPkr: "107500",
    paymentMethod: "RAAST",
    customerName: "Saad Bilal",
    shopName: "RB Tech",
    customerPhone: "+92-321-5558842",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-002",
    saleDate: "2026-08-19",
    quantitySold: 5,
    sellingPriceTotalPkr: "125000",
    customerDeliveryPkr: "1500",
    amountReceivedPkr: "125000",
    paymentMethod: "BANK_DEPOSIT",
    customerName: "Usman Raza",
    shopName: "Gaming PC Zone",
    customerPhone: "+92-333-5559920",
    customerCity: "Islamabad",
  });
  await seedSale({
    batchCode: "MC-26-002",
    saleDate: "2026-08-23",
    quantitySold: 3,
    sellingPriceTotalPkr: "76500",
    customerDeliveryPkr: "1000",
    amountReceivedPkr: "76500",
    paymentMethod: "CASH_IN_HAND",
    customerName: "Farhan Siddiqui",
    shopName: "Mentor Gaming Store",
    customerPhone: "+92-345-5554410",
    customerCity: "Rawalpindi",
  });
  await seedSale({
    batchCode: "MC-26-003",
    saleDate: "2026-08-24",
    quantitySold: 5,
    sellingPriceTotalPkr: "145000",
    customerDeliveryPkr: "1800",
    amountReceivedPkr: "145000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Hamza Tariq",
    shopName: "Crown Computers",
    customerPhone: "+92-300-5551021",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-004",
    saleDate: "2026-08-28",
    quantitySold: 10,
    sellingPriceTotalPkr: "102000",
    customerDeliveryPkr: "1200",
    amountReceivedPkr: "102000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Zeeshan Ali",
    shopName: "Renderstad",
    customerPhone: "+92-312-5553318",
    customerCity: "Karachi",
  });
  await seedSale({
    batchCode: "MC-26-005",
    saleDate: "2026-08-30",
    quantitySold: 6,
    sellingPriceTotalPkr: "156000",
    customerDeliveryPkr: "1400",
    amountReceivedPkr: "156000",
    paymentMethod: "RAAST",
    customerName: "Bilal Ahmed",
    shopName: "MSI Revolution",
    customerPhone: "+92-301-5557712",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-006",
    saleDate: "2026-09-02",
    quantitySold: 8,
    sellingPriceTotalPkr: "78400",
    customerDeliveryPkr: "1400",
    amountReceivedPkr: "78400",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Saad Bilal",
    shopName: "RB Tech",
    customerPhone: "+92-321-5558842",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-007",
    saleDate: "2026-09-06",
    quantitySold: 6,
    sellingPriceTotalPkr: "90000",
    customerDeliveryPkr: "1800",
    amountReceivedPkr: "90000",
    paymentMethod: "BANK_DEPOSIT",
    customerName: "Usman Raza",
    shopName: "Gaming PC Zone",
    customerPhone: "+92-333-5559920",
    customerCity: "Islamabad",
  });
  await seedSale({
    batchCode: "MC-26-008",
    saleDate: "2026-09-09",
    quantitySold: 4,
    sellingPriceTotalPkr: "126000",
    customerDeliveryPkr: "2400",
    amountReceivedPkr: "126000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Farhan Siddiqui",
    shopName: "Mentor Gaming Store",
    customerPhone: "+92-345-5554410",
    customerCity: "Rawalpindi",
  });
  // Partial sale on MC-26-009 (10x ARGB Extension Cables -> sell 2, leave 8 in stock!)
  await seedSale({
    batchCode: "MC-26-009",
    saleDate: "2026-09-12",
    quantitySold: 2,
    sellingPriceTotalPkr: "8800",
    customerDeliveryPkr: "400",
    amountReceivedPkr: "8800",
    paymentMethod: "CASH_IN_HAND",
    customerName: "Hassan Mehmood",
    customerPhone: "+92-334-5556109",
    customerCity: "Peshawar",
    remarks: "Sold 2 units, 8 units remain in stock asset value",
  });
  await seedSale({
    batchCode: "MC-26-010",
    saleDate: "2026-09-15",
    quantitySold: 4,
    sellingPriceTotalPkr: "332000",
    customerDeliveryPkr: "2600",
    amountReceivedPkr: "332000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Hamza Tariq",
    shopName: "Crown Computers",
    customerPhone: "+92-300-5551021",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-011",
    saleDate: "2026-09-16",
    quantitySold: 6,
    sellingPriceTotalPkr: "252000",
    customerDeliveryPkr: "1500",
    amountReceivedPkr: "252000",
    paymentMethod: "RAAST",
    customerName: "Zeeshan Ali",
    shopName: "Renderstad",
    customerPhone: "+92-312-5553318",
    customerCity: "Karachi",
  });

  // Period 2 Sales (2026-09-17 to 2026-10-18: Tour De Swat 12%, Zahidullah 4%, Owner 84%)
  await seedSale({
    batchCode: "MC-26-012",
    saleDate: "2026-09-20",
    quantitySold: 4,
    sellingPriceTotalPkr: "168000",
    customerDeliveryPkr: "1600",
    amountReceivedPkr: "168000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Bilal Ahmed",
    shopName: "MSI Revolution",
    customerPhone: "+92-301-5557712",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-013",
    saleDate: "2026-09-24",
    quantitySold: 6,
    sellingPriceTotalPkr: "171000",
    customerDeliveryPkr: "1200",
    amountReceivedPkr: "171000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Saad Bilal",
    shopName: "RB Tech",
    customerPhone: "+92-321-5558842",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-014",
    saleDate: "2026-09-27",
    quantitySold: 4,
    sellingPriceTotalPkr: "148000",
    customerDeliveryPkr: "1000",
    amountReceivedPkr: "148000",
    paymentMethod: "BANK_DEPOSIT",
    customerName: "Usman Raza",
    shopName: "Gaming PC Zone",
    customerPhone: "+92-333-5559920",
    customerCity: "Islamabad",
  });
  await seedSale({
    batchCode: "MC-26-015",
    saleDate: "2026-10-01",
    quantitySold: 3,
    sellingPriceTotalPkr: "576000",
    customerDeliveryPkr: "2800",
    amountReceivedPkr: "576000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Hamza Tariq",
    shopName: "Crown Computers",
    customerPhone: "+92-300-5551021",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-016",
    saleDate: "2026-10-04",
    quantitySold: 2,
    sellingPriceTotalPkr: "52000",
    customerDeliveryPkr: "1200",
    amountReceivedPkr: "52000",
    paymentMethod: "RAAST",
    customerName: "Farhan Siddiqui",
    shopName: "Mentor Gaming Store",
    customerPhone: "+92-345-5554410",
    customerCity: "Rawalpindi",
  });
  await seedSale({
    batchCode: "MC-26-017",
    saleDate: "2026-10-06",
    quantitySold: 3,
    sellingPriceTotalPkr: "111000",
    customerDeliveryPkr: "1400",
    amountReceivedPkr: "111000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Zeeshan Ali",
    shopName: "Renderstad",
    customerPhone: "+92-312-5553318",
    customerCity: "Karachi",
  });
  await seedSale({
    batchCode: "MC-26-018",
    saleDate: "2026-10-09",
    quantitySold: 8,
    sellingPriceTotalPkr: "25600",
    customerDeliveryPkr: "600",
    amountReceivedPkr: "25600",
    paymentMethod: "CASH_IN_HAND",
    customerName: "Kamran Khan",
    customerPhone: "+92-315-5552090",
    customerCity: "Swat",
  });
  await seedSale({
    batchCode: "MC-26-019",
    saleDate: "2026-10-12",
    quantitySold: 2,
    sellingPriceTotalPkr: "96000",
    customerDeliveryPkr: "1100",
    amountReceivedPkr: "96000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Bilal Ahmed",
    shopName: "MSI Revolution",
    customerPhone: "+92-301-5557712",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-020",
    saleDate: "2026-10-15",
    quantitySold: 4,
    sellingPriceTotalPkr: "272000",
    customerDeliveryPkr: "1600",
    amountReceivedPkr: "272000",
    paymentMethod: "BANK_DEPOSIT",
    customerName: "Saad Bilal",
    shopName: "RB Tech",
    customerPhone: "+92-321-5558842",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-022",
    saleDate: "2026-10-17",
    quantitySold: 3,
    sellingPriceTotalPkr: "375000",
    customerDeliveryPkr: "2500",
    amountReceivedPkr: "375000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Hamza Tariq",
    shopName: "Crown Computers",
    customerPhone: "+92-300-5551021",
    customerCity: "Lahore",
  });

  // Period 3 Sales (2026-10-19 onward: Tour De Swat 12%, Zahidullah 4%, Kamil Mother 5%, Owner 79%)
  await seedSale({
    batchCode: "MC-26-023",
    saleDate: "2026-10-21",
    quantitySold: 4,
    sellingPriceTotalPkr: "114000",
    customerDeliveryPkr: "1000",
    amountReceivedPkr: "114000",
    paymentMethod: "RAAST",
    customerName: "Usman Raza",
    shopName: "Gaming PC Zone",
    customerPhone: "+92-333-5559920",
    customerCity: "Islamabad",
  });
  await seedSale({
    batchCode: "MC-26-024",
    saleDate: "2026-10-24",
    quantitySold: 5,
    sellingPriceTotalPkr: "99500",
    customerDeliveryPkr: "1000",
    amountReceivedPkr: "99500",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Farhan Siddiqui",
    shopName: "Mentor Gaming Store",
    customerPhone: "+92-345-5554410",
    customerCity: "Rawalpindi",
  });
  await seedSale({
    batchCode: "MC-26-026",
    saleDate: "2026-10-27",
    quantitySold: 3,
    sellingPriceTotalPkr: "306000",
    customerDeliveryPkr: "1500",
    amountReceivedPkr: "306000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Zeeshan Ali",
    shopName: "Renderstad",
    customerPhone: "+92-312-5553318",
    customerCity: "Karachi",
  });
  await seedSale({
    batchCode: "MC-26-027",
    saleDate: "2026-10-30",
    quantitySold: 1,
    sellingPriceTotalPkr: "268000",
    customerDeliveryPkr: "1800",
    amountReceivedPkr: "268000",
    paymentMethod: "BANK_DEPOSIT",
    customerName: "Bilal Ahmed",
    shopName: "MSI Revolution",
    customerPhone: "+92-301-5557712",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-028",
    saleDate: "2026-11-02",
    quantitySold: 2,
    sellingPriceTotalPkr: "82000",
    customerDeliveryPkr: "1200",
    amountReceivedPkr: "82000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Saad Bilal",
    shopName: "RB Tech",
    customerPhone: "+92-321-5558842",
    customerCity: "Lahore",
  });
  // Full combo sale from MC-26-029 (1 of 2 units sold intact)
  await seedSale({
    batchCode: "MC-26-029",
    saleDate: "2026-11-05",
    quantitySold: 1,
    sellingPriceTotalPkr: "136000",
    customerDeliveryPkr: "1400",
    amountReceivedPkr: "136000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Usman Raza",
    shopName: "Gaming PC Zone",
    customerPhone: "+92-333-5559920",
    customerCity: "Islamabad",
  });

  // Split Combo Sale on MC-26-030 (1 of 2 combos split across two buyers!)
  const combo30 = batchesByCode.get("MC-26-030")!;
  const combo30UnitCost = combo30.unitLandedCostPkr;
  const cpuCostShare = combo30UnitCost.mul("0.58").toDecimalPlaces(2);
  const moboCostShare = combo30UnitCost.minus(cpuCostShare).toDecimalPlaces(2);

  await seedSale({
    batchCode: "MC-26-030",
    saleDate: "2026-11-08",
    quantitySold: 1,
    cogsOverridePkr: cpuCostShare.toString(),
    itemDescriptionOverride: "Intel Core i7-14700K (Split from Combo MC-26-030)",
    isSplitComponent: true,
    sellingPriceTotalPkr: "105000",
    customerDeliveryPkr: "800",
    amountReceivedPkr: "105000",
    paymentMethod: "RAAST",
    customerName: "Talha Nadeem",
    customerPhone: "+92-322-5551104",
    customerCity: "Multan",
    remarks: "Split combo component 1/2",
  });
  await seedSale({
    batchCode: "MC-26-030",
    saleDate: "2026-11-09",
    quantitySold: 0,
    cogsOverridePkr: moboCostShare.toString(),
    itemDescriptionOverride:
      "MSI Z790 Tomahawk WiFi Motherboard (Split from Combo MC-26-030)",
    isSplitComponent: true,
    sellingPriceTotalPkr: "74000",
    customerDeliveryPkr: "900",
    amountReceivedPkr: "40000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Farhan Siddiqui",
    shopName: "Mentor Gaming Store",
    customerPhone: "+92-345-5554410",
    customerCity: "Rawalpindi",
    remarks: "Split combo component 2/2 — partial balance pending",
  });

  await seedSale({
    batchCode: "MC-26-031",
    saleDate: "2026-11-11",
    quantitySold: 3,
    sellingPriceTotalPkr: "67500",
    customerDeliveryPkr: "900",
    amountReceivedPkr: "67500",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Zeeshan Ali",
    shopName: "Renderstad",
    customerPhone: "+92-312-5553318",
    customerCity: "Karachi",
  });
  await seedSale({
    batchCode: "MC-26-032",
    saleDate: "2026-11-14",
    quantitySold: 3,
    sellingPriceTotalPkr: "294000",
    customerDeliveryPkr: "1800",
    amountReceivedPkr: "294000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Hamza Tariq",
    shopName: "Crown Computers",
    customerPhone: "+92-300-5551021",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-033",
    saleDate: "2026-11-16",
    quantitySold: 2,
    sellingPriceTotalPkr: "64000",
    customerDeliveryPkr: "800",
    amountReceivedPkr: "64000",
    paymentMethod: "RAAST",
    customerName: "Saad Bilal",
    shopName: "RB Tech",
    customerPhone: "+92-321-5558842",
    customerCity: "Lahore",
  });
  await seedSale({
    batchCode: "MC-26-034",
    saleDate: "2026-11-18",
    quantitySold: 1,
    sellingPriceTotalPkr: "48500",
    customerDeliveryPkr: "1200",
    amountReceivedPkr: "0",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Bilal Ahmed",
    shopName: "MSI Revolution",
    customerPhone: "+92-301-5557712",
    customerCity: "Lahore",
    remarks: "Pending credit invoice — due Dec 1",
  });
  await seedSale({
    batchCode: "MC-26-035",
    saleDate: "2026-11-20",
    quantitySold: 2,
    sellingPriceTotalPkr: "79000",
    customerDeliveryPkr: "900",
    amountReceivedPkr: "79000",
    paymentMethod: "ONLINE_TRANSFER",
    customerName: "Usman Raza",
    shopName: "Gaming PC Zone",
    customerPhone: "+92-333-5559920",
    customerCity: "Islamabad",
  });
  await seedSale({
    batchCode: "MC-26-036",
    saleDate: "2026-11-22",
    quantitySold: 1,
    sellingPriceTotalPkr: "162000",
    customerDeliveryPkr: "1100",
    amountReceivedPkr: "100000",
    paymentMethod: "BANK_DEPOSIT",
    customerName: "Zeeshan Ali",
    shopName: "Renderstad",
    customerPhone: "+92-312-5553318",
    customerCity: "Karachi",
    remarks: "PKR 62,000 balance receivable on delivery confirmation",
  });
  await seedSale({
    batchCode: "MC-26-038",
    saleDate: "2026-11-25",
    quantitySold: 5,
    sellingPriceTotalPkr: "19500",
    customerDeliveryPkr: "500",
    amountReceivedPkr: "19500",
    paymentMethod: "CASH_IN_HAND",
    customerName: "Hamza Tariq",
    shopName: "Crown Computers",
    customerPhone: "+92-300-5551021",
    customerCity: "Lahore",
  });

  // 7. Indirect Expenses with time-bound equity deductions
  await seedInitialIndirectExpenses();

  // 8. Initial Audit Log
  await prisma.auditLog.create({
    data: {
      userId: adminUser.id,
      action: "SYSTEM_SEED",
      entityType: "System",
      details: {
        batchesCreated: BATCH_TEMPLATES.length,
        snapshotsCreated: 3,
        shareholdersCreated: 4,
      },
    },
  });

  console.log("Seed completed successfully!");
  console.log("Admin login: admin@malakcomputers.pk / Admin@Malak2026!");
  console.log(
    "Investor logins: tourdeswat@malakcomputers.pk, zahid@malakcomputers.pk, kamil@malakcomputers.pk / Investor@2026!",
  );
}

export async function seedInitialIndirectExpenses() {
  const snapshots = await prisma.equitySnapshot.findMany({
    orderBy: { effectiveFrom: "asc" },
    include: { allocations: { include: { shareholder: true } } },
  });
  if (snapshots.length === 0) return;

  const sampleExpenses: Array<{
    expenseCode: string;
    date: string;
    title: string;
    category: IndirectExpenseCategory;
    amountPkr: string;
    paymentMethod: PaymentMethod;
    deductFromProfit: boolean;
    notes?: string;
  }> = [
    {
      expenseCode: "EXP-26-001",
      date: "2026-08-22",
      title: "Heavy-duty anti-static bubble wrap & shipping cartons",
      category: IndirectExpenseCategory.PACKAGING_SUPPLIES,
      amountPkr: "6500.00",
      paymentMethod: PaymentMethod.CASH_IN_HAND,
      deductFromProfit: true,
      notes: "Bulk packaging supplies for nationwide dispatch",
    },
    {
      expenseCode: "EXP-26-002",
      date: "2026-09-08",
      title: "WeChat / Alipay CNY exchange & wire transfer fee",
      category: IndirectExpenseCategory.CHINESE_PAYMENT_FEES,
      amountPkr: "4200.00",
      paymentMethod: PaymentMethod.ONLINE_TRANSFER,
      deductFromProfit: true,
      notes: "Shenzhen supplier remittance spread & gateway fee",
    },
    {
      expenseCode: "EXP-26-003",
      date: "2026-09-28",
      title: "Lahore & Rawalpindi wholesale shop visit fuel & toll",
      category: IndirectExpenseCategory.TRAVEL_TRANSPORT,
      amountPkr: "4800.00",
      paymentMethod: PaymentMethod.CASH_IN_HAND,
      deductFromProfit: true,
    },
    {
      expenseCode: "EXP-26-004",
      date: "2026-10-12",
      title: "Partner & wholesale buyer dinner meeting (Crown Computers)",
      category: IndirectExpenseCategory.TEAM_MEETINGS,
      amountPkr: "7400.00",
      paymentMethod: PaymentMethod.RAAST,
      deductFromProfit: true,
    },
    {
      expenseCode: "EXP-26-005",
      date: "2026-10-26",
      title: "RMA fan replacement & thermal repaste service",
      category: IndirectExpenseCategory.WARRANTY_RMA,
      amountPkr: "5500.00",
      paymentMethod: PaymentMethod.CASH_IN_HAND,
      deductFromProfit: true,
    },
    {
      expenseCode: "EXP-26-006",
      date: "2026-11-04",
      title: "Team tea, snacks & office refreshments",
      category: IndirectExpenseCategory.FOOD_REFRESHMENTS,
      amountPkr: "3600.00",
      paymentMethod: PaymentMethod.CASH_IN_HAND,
      deductFromProfit: true,
    },
    {
      expenseCode: "EXP-26-007",
      date: "2026-11-12",
      title: "Client hospitality & Eid/launch gift box for RB Tech",
      category: IndirectExpenseCategory.GIFTS_HOSPITALITY,
      amountPkr: "6200.00",
      paymentMethod: PaymentMethod.ONLINE_TRANSFER,
      deductFromProfit: true,
    },
    {
      expenseCode: "EXP-26-008",
      date: "2026-11-15",
      title: "Benchmark test bench & diagnostic PSU tester",
      category: IndirectExpenseCategory.OTHER,
      amountPkr: "11000.00",
      paymentMethod: PaymentMethod.BANK_DEPOSIT,
      deductFromProfit: false,
      notes: "Internal workshop equipment — excluded from distributable profit",
    },
  ];

  for (const item of sampleExpenses) {
    const expDate = new Date(`${item.date}T00:00:00.000Z`);
    const snapshot =
      snapshots.find(
        (s) =>
          s.effectiveFrom <= expDate &&
          (s.effectiveTo === null || s.effectiveTo > expDate),
      ) ?? snapshots[snapshots.length - 1];

    const allocated = allocateIndirectExpenseAcrossShareholders(
      item.amountPkr,
      item.deductFromProfit,
      snapshot.allocations.map((a) => ({
        shareholderId: a.shareholderId,
        percentage: a.percentage,
        isOwner: a.shareholder.isOwner,
      })),
    );

    await prisma.indirectExpense.create({
      data: {
        expenseCode: item.expenseCode,
        date: expDate,
        title: item.title,
        category: item.category,
        amountPkr: new Prisma.Decimal(item.amountPkr),
        paymentMethod: item.paymentMethod,
        deductFromProfit: item.deductFromProfit,
        notes: item.notes ?? null,
        allocations: {
          create: allocated.map((a) => ({
            shareholderId: a.shareholderId,
            percentage: a.percentage,
            deductedAmountPkr: a.deductedAmountPkr,
          })),
        },
      },
    });
  }
}

const isDirectExecution = process.argv[1]?.replace(/\\/g, "/").endsWith("prisma/seed.ts");

if (isDirectExecution) {
  seedDatabase()
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
