import { Suspense } from "react";
import { requireUser } from "@/lib/rbac";
import { getInventoryBatches } from "@/lib/queries";
import { DashboardShell } from "@/components/dashboard-shell";
import { InventoryClient } from "@/components/inventory-client";
import { PageSkeleton } from "@/components/loading-skeleton";

async function InventoryContent() {
  const user = await requireUser();
  const batches = await getInventoryBatches();

  return (
    <DashboardShell
      user={user}
      title="Inventory & Direct Expenses"
      subtitle="Procurement batches (MC-26-001+), landed CNY/PKR costing, and partial-unit stock tracking"
    >
      <InventoryClient batches={batches} isAdmin={user.role === "ADMIN"} />
    </DashboardShell>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InventoryContent />
    </Suspense>
  );
}
