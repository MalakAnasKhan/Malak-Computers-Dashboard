import { Suspense } from "react";
import { requireUser } from "@/lib/rbac";
import { getGeneralExpensesData } from "@/lib/queries";
import { DashboardShell } from "@/components/dashboard-shell";
import { ExpensesClient } from "@/components/expenses-client";
import { PageSkeleton } from "@/components/loading-skeleton";

async function ExpensesContent() {
  const user = await requireUser();
  const data = await getGeneralExpensesData();

  return (
    <DashboardShell
      user={user}
      title="General Overhead Expenses"
      subtitle="Packaging, local logistics, RMA/warranty claims, and profit-deduction controls"
    >
      <ExpensesClient {...data} isAdmin={user.role === "ADMIN"} />
    </DashboardShell>
  );
}

export default function ExpensesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExpensesContent />
    </Suspense>
  );
}
