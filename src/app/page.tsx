import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Boxes,
  CircleDollarSign,
  Landmark,
  Percent,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/rbac";
import { getExecutiveDashboardData } from "@/lib/queries";
import { formatPkr } from "@/lib/calculations";
import { DashboardShell } from "@/components/dashboard-shell";
import { ExecutiveCharts } from "@/components/executive-charts";
import { PageSkeleton } from "@/components/loading-skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

async function ExecutiveOverviewContent() {
  const user = await requireUser();
  const data = await getExecutiveDashboardData(user);
  const { kpis } = data;

  return (
    <DashboardShell
      user={user}
      title="Executive Overview"
      subtitle="Real-time financial position, inventory asset value, and shareholder profit performance"
      actions={
        user.role === "ADMIN" ? (
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/inventory">
                Manage Inventory <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/sales">
                Record Sale <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        ) : undefined
      }
    >
      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Capital Invested
            </CardTitle>
            <Landmark className="h-4 w-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {formatPkr(kpis.totalCapitalInvested)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Combined shareholder capital across {kpis.totalBatchesCount} import batches
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Active Inventory Asset Value
            </CardTitle>
            <Boxes className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {formatPkr(kpis.activeInventoryValue)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              In Stock: {formatPkr(kpis.inStockAssetValue)} • In Transit:{" "}
              {formatPkr(kpis.inTransitAssetValue)} ({kpis.totalUnitsRemaining} units)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Realized Revenue
            </CardTitle>
            <CircleDollarSign className="h-4 w-4 text-sky-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {formatPkr(kpis.totalRevenue)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Across {kpis.totalSalesCount} sales • COGS: {formatPkr(kpis.totalCogs)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              True Net Profit (After Indirect)
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatPkr(kpis.trueNetProfit)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Gross Item Profit: {formatPkr(kpis.grossItemProfit)} − Indirect:{" "}
              {formatPkr(kpis.totalIndirectExpenses)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Profit Margin % (Gross vs. Net)
            </CardTitle>
            <Percent className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {kpis.trueNetMarginPercent.toFixed(2)}%
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                ({kpis.overallMarginPercent.toFixed(2)}% gross)
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Delivery: {formatPkr(kpis.totalDelivery)} • Indirect:{" "}
              {formatPkr(kpis.totalIndirectExpenses)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Cash Collected vs. Receivables
            </CardTitle>
            <Wallet className="h-4 w-4 text-violet-500" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatPkr(kpis.cashCollected)}
              </span>
              <span className="text-sm font-semibold text-amber-500 tabular-nums">
                {formatPkr(kpis.receivablesPending)} due
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Cash in Hand: {formatPkr(kpis.cashInHandCollected)} • Bank/Raast:{" "}
              {formatPkr(kpis.bankAndDigitalCollected)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <ExecutiveCharts
        monthlyTrend={data.monthlyTrend}
        profitDistribution={data.profitDistribution}
        categoryBreakdown={data.categoryBreakdown}
        equityNote={data.currentEquityLabel}
      />
    </DashboardShell>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExecutiveOverviewContent />
    </Suspense>
  );
}
