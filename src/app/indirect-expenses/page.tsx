import { Suspense } from "react";
import { requireUser } from "@/lib/rbac";
import { getIndirectExpensesData } from "@/lib/queries";
import { DashboardShell } from "@/components/dashboard-shell";
import { IndirectExpensesClient } from "@/components/indirect-expenses-client";
import { PageSkeleton } from "@/components/loading-skeleton";

async function IndirectExpensesContent() {
  const user = await requireUser();
  const data = await getIndirectExpensesData(user);

  return (
    <DashboardShell
      user={user}
      title="Indirect Expenses"
      subtitle="Business overhead, CNY remittance fees, travel & refreshments — automatically deducted by time-bound equity"
    >
      <IndirectExpensesClient {...data} />
    </DashboardShell>
  );
}

export default function IndirectExpensesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <IndirectExpensesContent />
    </Suspense>
  );
}
