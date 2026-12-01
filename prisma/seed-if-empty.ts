try {
  process.loadEnvFile?.();
} catch {
  // .env not present
}
import { seedDatabase, seedPrisma } from "./seed";

async function main() {
  const existingUsers = await seedPrisma.user.count();
  if (existingUsers > 0) {
    console.log(
      `Database already initialized (${existingUsers} users found). Skipping seed.`,
    );
    return;
  }

  console.log("Empty database detected — running initial Malak Computers seed...");
  await seedDatabase();
}

main()
  .catch((err) => {
    console.error("seed-if-empty failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await seedPrisma.$disconnect();
  });
