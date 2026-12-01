"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPkr } from "@/lib/calculations";

const COLORS = ["#0ea5e9", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6"];

interface ExecutiveChartsProps {
  monthlyTrend: Array<{
    month: string;
    revenue: number;
    cogs: number;
    grossProfit: number;
    indirectExpenses: number;
    netProfit: number;
  }>;
  profitDistribution: Array<{
    name: string;
    value: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    revenue: number;
    cogs: number;
    netProfit: number;
    units: number;
  }>;
  equityNote: string;
}

function CustomPkrTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-card p-3 text-xs shadow-lg">
      {label && <p className="mb-1.5 font-semibold">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || COLORS[idx % COLORS.length] }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums">
              {formatPkr(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExecutiveCharts({
  monthlyTrend,
  profitDistribution,
  categoryBreakdown,
  equityNote,
}: ExecutiveChartsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Monthly Revenue vs. COGS vs. Net Profit</CardTitle>
          <CardDescription>
            Net Profit is computed after subtracting each month&apos;s deductible indirect expenses (PKR)
          </CardDescription>
        </CardHeader>
        <CardContent className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyTrend} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="opacity-15" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `${Math.round(v / 1000)}k`}
              />
              <Tooltip content={<CustomPkrTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revenue" name="Revenue" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              <Bar dataKey="cogs" name="COGS" fill="#64748b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="indirectExpenses" name="Indirect Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="netProfit" name="True Net Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Net Profit Distribution by Shareholder</CardTitle>
          <CardDescription>
            {equityNote || "Net of sales allocations minus indirect expense shares"}
          </CardDescription>
        </CardHeader>
        <CardContent className="h-80 flex flex-col justify-between">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={profitDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {profitDistribution.map((_, index) => (
                    <Cell
                      key={index}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomPkrTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 text-xs">
            {profitDistribution.map((entry, idx) => (
              <div key={entry.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2 truncate">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                  />
                  <span className="truncate">{entry.name}</span>
                </span>
                <span className="font-semibold tabular-nums">
                  {formatPkr(entry.value)}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Category Profitability Breakdown</CardTitle>
          <CardDescription>
            Net profit and revenue across hardware categories
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={categoryBreakdown}
              margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="opacity-15" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `${Math.round(v / 1000)}k`}
              />
              <Tooltip content={<CustomPkrTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="revenue" name="Revenue" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="netProfit" name="Net Profit" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
