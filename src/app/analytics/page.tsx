import { Suspense } from "react";
import { requireUser } from "@/lib/rbac";
import { getAnalyticsData } from "@/lib/queries";
import { DashboardShell } from "@/components/dashboard-shell";
import { AnalyticsClient } from "@/components/analytics-client";
import { PageSkeleton } from "@/components/loading-skeleton";

async function AnalyticsContent() {
  const user = await requireUser();
  const data = await getAnalyticsData();

  return (
    <DashboardShell
      user={user}
      title="Product & Category Analytics"
      subtitle="Best-selling hardware, highest-margin SKUs, and >30-day aging inventory alerts"
    >
      <AnalyticsClient {...data} />
    </DashboardShell>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AnalyticsContent />
    </Suspense>
  );
}
