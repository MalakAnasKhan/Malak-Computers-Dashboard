try {
  process.loadEnvFile?.();
} catch {
  // .env not present
}
import {
  seedDatabase,
  seedInitialIndirectExpenses,
  seedPrisma,
} from "./seed";

async function main() {
  const existingUsers = await seedPrisma.user.count();
  if (existingUsers === 0) {
    console.log("Empty database detected — running initial Malak Computers seed...");
    await seedDatabase();
    return;
  }

  const existingIndirectExpenses = await seedPrisma.indirectExpense.count();
  if (existingIndirectExpenses === 0) {
    console.log(
      "Existing database missing indirect expenses — seeding initial IndirectExpense records...",
    );
    await seedInitialIndirectExpenses();
    return;
  }

  console.log(
    `Database already initialized (${existingUsers} users, ${existingIndirectExpenses} indirect expenses found). Skipping seed.`,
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
