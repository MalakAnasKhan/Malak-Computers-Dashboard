"use client";

import * as React from "react";
import {
  CheckCircle,
  Lock,
  Plus,
  Search,
  Split,
  Trash2,
} from "lucide-react";
import { deleteSaleAction, updateSalePaymentAction } from "@/app/actions/sales";
import { formatPkr, getMarginTier } from "@/lib/calculations";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";
import {
  RecordSaleModal,
  type SaleableBatchOption,
} from "@/components/record-sale-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface SerializedSale {
  id: string;
  saleDate: string;
  inventoryBatchId: string;
  batchCode: string;
  productName: string;
  categoryLabel: string;
  isSplitComponent: boolean;
  quantitySold: number;
  cogsPkr: string;
  sellingPriceTotalPkr: string;
  customerDeliveryPkr: string;
  netProfitPkr: string;
  profitMarginPercent: string;
  amountReceivedPkr: string;
  balancePendingPkr: string;
  paymentStatus: string;
  paymentMethod: string;
  customerName: string;
  shopName: string | null;
  customerPhone: string | null;
  customerCity: string | null;
  remarks: string | null;
  allocations: Array<{
    shareholderId: string;
    shareholderName: string;
    equityPercent: string;
    profitAmountPkr: string;
  }>;
}

interface CustomerDirectoryEntry {
  key: string;
  displayName: string;
  shopName: string | null;
  customerName: string;
  city: string | null;
  phone: string | null;
  ordersCount: number;
  totalSpentPkr: number;
  pendingPkr: number;
  lastOrderDate: string;
}

interface SalesClientProps {
  sales: SerializedSale[];
  customerDirectory: CustomerDirectoryEntry[];
  saleableBatches: SaleableBatchOption[];
  isAdmin: boolean;
}

export function SalesClient({
  sales,
  customerDirectory,
  saleableBatches,
  isAdmin,
}: SalesClientProps) {
  const [search, setSearch] = React.useState("");
  const [paymentFilter, setPaymentFilter] = React.useState("ALL");
  const [saleModalOpen, setSaleModalOpen] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const filteredSales = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (paymentFilter !== "ALL" && s.paymentStatus !== paymentFilter) return false;
      if (!q) return true;
      return (
        s.batchCode.toLowerCase().includes(q) ||
        s.productName.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        (s.shopName ?? "").toLowerCase().includes(q) ||
        (s.customerCity ?? "").toLowerCase().includes(q)
      );
    });
  }, [sales, search, paymentFilter]);

  async function handleMarkPaid(sale: SerializedSale) {
    setBusyId(sale.id);
    setError(null);
    try {
      const res = await updateSalePaymentAction({
        saleId: sale.id,
        amountReceivedPkr: sale.sellingPriceTotalPkr,
      });
      if (!res.ok) setError(res.error);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteSale(saleId: string) {
    setBusyId(saleId);
    setError(null);
    try {
      const res = await deleteSaleAction(saleId);
      if (!res.ok) setError(res.error);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Investor View-Only Mode: Customer phone numbers and private contact remarks are masked, and only your personal profit share is displayed per sale.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">
          {error}
        </div>
      )}

      <Tabs defaultValue="ledger">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="ledger">Sales Ledger ({sales.length})</TabsTrigger>
            <TabsTrigger value="directory">
              Customer &amp; Shop Directory ({customerDirectory.length})
            </TabsTrigger>
          </TabsList>

          {isAdmin && (
            <Button onClick={() => setSaleModalOpen(true)}>
              <Plus className="h-4 w-4" /> Record New Sale
            </Button>
          )}
        </div>

        <TabsContent value="ledger" className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center gap-3">
              <div className="relative min-w-[240px] flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search product, batch code, shop, customer, city..."
                  className="pl-9"
                />
              </div>

              <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Payment Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Payment Statuses</SelectItem>
                  <SelectItem value="RECEIVED">Received</SelectItem>
                  <SelectItem value="PARTIAL">Partial</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date / Batch</TableHead>
                    <TableHead>Item Sold</TableHead>
                    <TableHead>Buyer / Shop</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Selling Price</TableHead>
                    <TableHead className="text-right">COGS + Deliv.</TableHead>
                    <TableHead className="text-right">Net Profit</TableHead>
                    <TableHead>Margin</TableHead>
                    <TableHead>Payment</TableHead>
                    {isAdmin && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSales.map((sale) => {
                    const tier = getMarginTier(sale.profitMarginPercent);
                    const marginBadgeVariant =
                      tier === "high"
                        ? "success"
                        : tier === "medium"
                          ? "warning"
                          : "danger";
                    const payBadgeVariant =
                      sale.paymentStatus === "RECEIVED"
                        ? "success"
                        : sale.paymentStatus === "PARTIAL"
                          ? "warning"
                          : "danger";
                    const pendingNum = Number(sale.balancePendingPkr);

                    return (
                      <TableRow key={sale.id}>
                        <TableCell className="whitespace-nowrap">
                          <div className="text-xs font-medium">
                            {sale.saleDate.slice(0, 10)}
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {sale.batchCode}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 font-medium max-w-[260px]">
                            {sale.isSplitComponent && (
                              <span title="Split Combo Component">
                                <Split className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                              </span>
                            )}
                            <span>{sale.productName}</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {sale.categoryLabel}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-xs">
                            {sale.shopName || sale.customerName}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {sale.shopName ? `${sale.customerName} • ` : ""}
                            {sale.customerCity ?? "PK"}
                            {sale.customerPhone ? ` • ${sale.customerPhone}` : ""}
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {sale.isSplitComponent && sale.quantitySold === 0
                            ? "Split"
                            : sale.quantitySold}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                          {formatPkr(sale.sellingPriceTotalPkr)}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums whitespace-nowrap">
                          <div>{formatPkr(sale.cogsPkr)}</div>
                          {Number(sale.customerDeliveryPkr) > 0 && (
                            <div className="text-muted-foreground">
                              +{formatPkr(sale.customerDeliveryPkr)} deliv.
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {formatPkr(sale.netProfitPkr)}
                          </div>
                          {sale.allocations.length > 0 && (
                            <div className="text-[10px] text-muted-foreground tabular-nums">
                              {isAdmin
                                ? `${sale.allocations.length} shares`
                                : `Your share (${sale.allocations[0].equityPercent}%): ${formatPkr(sale.allocations[0].profitAmountPkr)}`}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={marginBadgeVariant}>
                            {Number(sale.profitMarginPercent).toFixed(2)}%
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={payBadgeVariant}>
                            {
                              PAYMENT_STATUS_LABELS[
                                sale.paymentStatus as keyof typeof PAYMENT_STATUS_LABELS
                              ]
                            }
                          </Badge>
                          <div className="mt-1 text-[10px] text-muted-foreground">
                            {
                              PAYMENT_METHOD_LABELS[
                                sale.paymentMethod as keyof typeof PAYMENT_METHOD_LABELS
                              ]
                            }
                            {pendingNum > 0 && (
                              <span className="block text-amber-500 font-medium tabular-nums">
                                Due: {formatPkr(pendingNum)}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        {isAdmin && (
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="flex justify-end gap-1">
                              {sale.paymentStatus !== "RECEIVED" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busyId === sale.id}
                                  onClick={() => handleMarkPaid(sale)}
                                >
                                  <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                                  Mark Paid
                                </Button>
                              )}
                              <Button
                                size="icon"
                                variant="ghost"
                                disabled={busyId === sale.id}
                                onClick={() => handleDeleteSale(sale.id)}
                                title="Delete sale and restore stock"
                              >
                                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                  {filteredSales.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={isAdmin ? 10 : 9}
                        className="py-10 text-center text-muted-foreground"
                      >
                        No sales match your filter criteria.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="directory">
          <Card>
            <CardHeader>
              <CardTitle>Wholesale Shops &amp; Repeat Customers</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Shop / Buyer</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Total Volume</TableHead>
                    <TableHead className="text-right">Pending Due</TableHead>
                    <TableHead>Last Order</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customerDirectory.map((c) => (
                    <TableRow key={c.key}>
                      <TableCell className="font-medium">
                        {c.displayName}
                        {c.ordersCount >= 2 && (
                          <Badge variant="info" className="ml-2">
                            Repeat Buyer
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{c.city ?? "—"}</TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {c.phone ?? "—"}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {c.ordersCount}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatPkr(c.totalSpentPkr)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.pendingPkr > 0 ? (
                          <span className="font-semibold text-amber-500">
                            {formatPkr(c.pendingPkr)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Settled</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {c.lastOrderDate.slice(0, 10)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {isAdmin && (
        <RecordSaleModal
          open={saleModalOpen}
          onOpenChange={setSaleModalOpen}
          batches={saleableBatches}
        />
      )}
    </div>
  );
}
