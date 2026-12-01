try {
  process.loadEnvFile?.();
} catch {
  // .env not present
}
import { seedDatabase, seedPrisma, verifyReconciliation } from "./seed";

async function main() {
  const existingUsers = await seedPrisma.user.count();
  if (existingUsers === 0) {
    console.log("Empty database detected — running Malak Computers exact seed...");
    await seedDatabase();
    await verifyReconciliation();
    return;
  }

  // One-time migration from previous sample dataset to exact spreadsheet production dataset
  const isOldDummyDataset = Boolean(
    await seedPrisma.inventoryBatch.findFirst({
      where: {
        batchCode: "MC-26-001",
        productName: "NVIDIA RTX 3070 Ti 8GB Colorful iGame Ultra",
      },
      select: { id: true },
    }),
  );

  if (isOldDummyDataset) {
    console.log(
      "Legacy sample seed detected — resetting database to exact spreadsheet figures...",
    );
    await seedDatabase();
    await verifyReconciliation();
    return;
  }

  console.log(
    `Production database already initialized (${existingUsers} users). Skipping seed.`,
  );
}

main()
  .catch((err) => {
    console.error("seed-if-empty failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await seedPrisma.$disconnect();
  });
