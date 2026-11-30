import { Suspense } from "react";
import { requireUser } from "@/lib/rbac";
import { getInStockBatchesForSaleModal, getSalesData } from "@/lib/queries";
import { DashboardShell } from "@/components/dashboard-shell";
import { SalesClient } from "@/components/sales-client";
import { PageSkeleton } from "@/components/loading-skeleton";

async function SalesContent() {
  const user = await requireUser();
  const [salesData, saleableBatches] = await Promise.all([
    getSalesData(user),
    user.role === "ADMIN" ? getInStockBatchesForSaleModal() : Promise.resolve([]),
  ]);

  return (
    <DashboardShell
      user={user}
      title="Sales & Customers Ledger"
      subtitle="Real-time order profitability, split-combo tracking, and wholesale partner directory"
    >
      <SalesClient
        sales={salesData.sales}
        customerDirectory={salesData.customerDirectory}
        saleableBatches={saleableBatches}
        isAdmin={user.role === "ADMIN"}
      />
    </DashboardShell>
  );
}

export default function SalesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SalesContent />
    </Suspense>
  );
}
