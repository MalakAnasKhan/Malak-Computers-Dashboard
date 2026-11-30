import { Suspense } from "react";
import { requireUser } from "@/lib/rbac";
import { getShareholdersPortalData } from "@/lib/queries";
import { DashboardShell } from "@/components/dashboard-shell";
import { InvestorsClient } from "@/components/investors-client";
import { PageSkeleton } from "@/components/loading-skeleton";

async function InvestorsContent() {
  const user = await requireUser();
  const data = await getShareholdersPortalData(user);

  return (
    <DashboardShell
      user={user}
      title="Shareholders & Equity Portal"
      subtitle="Time-bound cap table history, earned profit allocations, and capital/withdrawal ledgers"
    >
      <InvestorsClient {...data} />
    </DashboardShell>
  );
}

export default function InvestorsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InvestorsContent />
    </Suspense>
  );
}
