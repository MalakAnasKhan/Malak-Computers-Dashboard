"use client";

import { AlertTriangle, Award, Flame, TrendingUp } from "lucide-react";
import { formatPkr, getMarginTier } from "@/lib/calculations";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ProductStat {
  productName: string;
  categoryLabel: string;
  unitsSold: number;
  totalRevenue: number;
  totalCogs: number;
  totalNetProfit: number;
  marginPercent: number;
}

interface AgingBatch {
  id: string;
  batchCode: string;
  productName: string;
  categoryLabel: string;
  supplier: string;
  quantityRemaining: number;
  unitLandedCostPkr: number;
  tiedUpCapitalPkr: number;
  daysInStock: number;
  arrivedOrPurchasedDate: string;
}

interface AnalyticsClientProps {
  summary: {
    grossItemProfit: number;
    totalIndirectExpenses: number;
    trueNetProfit: number;
  };
  bestSellingByUnits: ProductStat[];
  mostProfitable: ProductStat[];
  highestMargin: ProductStat[];
  agingStock: AgingBatch[];
}

export function AnalyticsClient({
  summary,
  bestSellingByUnits,
  mostProfitable,
  highestMargin,
  agingStock,
}: AnalyticsClientProps) {
  const totalTiedUpAging = agingStock.reduce(
    (sum, b) => sum + b.tiedUpCapitalPkr,
    0,
  );

  return (
    <div className="space-y-6">
      {/* Profit Reconciliation Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Gross Item Profit (Product Margin)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {formatPkr(summary.grossItemProfit)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Total realized profit across sold SKUs before overhead
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Indirect Expenses Deducted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500 tabular-nums">
              -{formatPkr(summary.totalIndirectExpenses)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Overhead deducted from distributable business profit
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              True Net Profit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatPkr(summary.trueNetProfit)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Bottom-line distributable profit after indirect expenses
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Aging Stock Alert */}
      <Card className={agingStock.length > 0 ? "border-amber-500/40" : ""}>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Slow-Moving / Aging Stock Alert (&gt;30 Days in Stock)
              </CardTitle>
              <CardDescription>
                Unsold units sitting in inventory for more than 30 days
              </CardDescription>
            </div>
            <Badge variant={agingStock.length > 0 ? "warning" : "success"}>
              {agingStock.length > 0
                ? `${agingStock.length} lots • ${formatPkr(totalTiedUpAging)} tied up`
                : "All stock rotating <30 days"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Batch</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead className="text-right">Remaining</TableHead>
                <TableHead className="text-right">Tied-Up Cost</TableHead>
                <TableHead className="text-right">Age</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {agingStock.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {b.batchCode}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{b.productName}</div>
                    <div className="text-xs text-muted-foreground">
                      {b.categoryLabel}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">{b.supplier}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {b.quantityRemaining} units
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatPkr(b.tiedUpCapitalPkr)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant="warning">{b.daysInStock} days</Badge>
                  </TableCell>
                </TableRow>
              ))}
              {agingStock.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-6 text-center text-sm text-muted-foreground"
                  >
                    No slow-moving stock over 30 days.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Best-Selling Products */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-sky-500" />
              Best-Selling Products (Units &amp; Revenue)
            </CardTitle>
            <CardDescription>Top 10 items ranked by units sold</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Units</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bestSellingByUnits.map((p, idx) => (
                  <TableRow key={p.productName}>
                    <TableCell className="text-xs text-muted-foreground">
                      {idx + 1}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-xs">{p.productName}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {p.categoryLabel}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {p.unitsSold}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatPkr(p.totalRevenue)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Most Profitable Products */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-500" />
              Most Profitable Products (Net Profit PKR)
            </CardTitle>
            <CardDescription>
              Top 10 items ranked by total realized net profit
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Net Profit</TableHead>
                  <TableHead className="text-right">Margin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mostProfitable.map((p, idx) => {
                  const tier = getMarginTier(p.marginPercent);
                  return (
                    <TableRow key={p.productName}>
                      <TableCell className="text-xs text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-xs">{p.productName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {p.categoryLabel}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatPkr(p.totalNetProfit)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={
                            tier === "high"
                              ? "success"
                              : tier === "medium"
                                ? "warning"
                                : "danger"
                          }
                        >
                          {p.marginPercent.toFixed(2)}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Highest Margin Leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="h-4 w-4 text-violet-500" />
            Highest Net Margin % Products
          </CardTitle>
          <CardDescription>
            Efficiency leaders ranked by realized net profit percentage
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Units Sold</TableHead>
                <TableHead className="text-right">Total Revenue</TableHead>
                <TableHead className="text-right">Net Profit</TableHead>
                <TableHead className="text-right">Margin %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {highestMargin.map((p) => {
                const tier = getMarginTier(p.marginPercent);
                return (
                  <TableRow key={p.productName}>
                    <TableCell className="font-medium text-xs">
                      {p.productName}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {p.categoryLabel}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {p.unitsSold}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPkr(p.totalRevenue)}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatPkr(p.totalNetProfit)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        variant={
                          tier === "high"
                            ? "success"
                            : tier === "medium"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {p.marginPercent.toFixed(2)}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
