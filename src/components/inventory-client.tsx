"use client";

import * as React from "react";
import {
  CheckCircle2,
  PackagePlus,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import {
  createInventoryBatchAction,
  deleteInventoryBatchAction,
  updateBatchStatusAction,
} from "@/app/actions/inventory";
import { formatPkr } from "@/lib/calculations";
import { BATCH_STATUS_LABELS, CATEGORY_LABELS } from "@/lib/constants";
import type { SerializedBatch } from "@/lib/queries";
import { RecordSaleModal, type SaleableBatchOption } from "@/components/record-sale-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

interface InventoryClientProps {
  batches: SerializedBatch[];
  isAdmin: boolean;
}

const STATUS_BADGE_MAP: Record<
  string,
  "info" | "success" | "warning" | "secondary"
> = {
  PURCHASED_IN_TRANSIT: "info",
  IN_STOCK: "success",
  PARTIALLY_SOLD: "warning",
  SOLD_OUT: "secondary",
};

export function InventoryClient({ batches, isAdmin }: InventoryClientProps) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [categoryFilter, setCategoryFilter] = React.useState("ALL");
  const [supplierFilter, setSupplierFilter] = React.useState("ALL");

  const [addOpen, setAddOpen] = React.useState(false);
  const [saleOpen, setSaleOpen] = React.useState(false);
  const [selectedBatchForSale, setSelectedBatchForSale] = React.useState<string | null>(
    null,
  );
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  // Add batch form state with live CNY-to-PKR calculator
  const todayStr = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [purchaseDate, setPurchaseDate] = React.useState(todayStr);
  const [supplier, setSupplier] = React.useState("China (Shenzhen Direct)");
  const [productName, setProductName] = React.useState("");
  const [category, setCategory] = React.useState("GRAPHIC_CARD");
  const [quantityPurchased, setQuantityPurchased] = React.useState("1");
  const [unitPriceCny, setUnitPriceCny] = React.useState("");
  const [exchangeRate, setExchangeRate] = React.useState("39.25");
  const [basePricePkr, setBasePricePkr] = React.useState("");
  const [chinaDeliveryPkr, setChinaDeliveryPkr] = React.useState("0");
  const [internationalDeliveryPkr, setInternationalDeliveryPkr] = React.useState("0");
  const [pakistanDeliveryPkr, setPakistanDeliveryPkr] = React.useState("0");
  const [otherExpensePkr, setOtherExpensePkr] = React.useState("0");
  const [initialStatus, setInitialStatus] = React.useState("PURCHASED_IN_TRANSIT");
  const [remarks, setRemarks] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  function recalcBasePrice(nextQty: string, nextCny: string, nextRate: string) {
    const cny = Number(nextCny);
    const rate = Number(nextRate);
    const qty = Number(nextQty);
    if (cny > 0 && rate > 0 && qty > 0) {
      setBasePricePkr((cny * rate * qty).toFixed(2));
    }
  }

  const previewTotalCost =
    (Number(basePricePkr) || 0) +
    (Number(chinaDeliveryPkr) || 0) +
    (Number(internationalDeliveryPkr) || 0) +
    (Number(pakistanDeliveryPkr) || 0) +
    (Number(otherExpensePkr) || 0);
  const previewQty = Math.max(1, Number.parseInt(quantityPurchased || "1", 10) || 1);
  const previewUnitLanded = previewTotalCost / previewQty;

  const suppliers = React.useMemo(
    () => Array.from(new Set(batches.map((b) => b.supplier))).sort(),
    [batches],
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (categoryFilter !== "ALL" && b.category !== categoryFilter) return false;
      if (supplierFilter !== "ALL" && b.supplier !== supplierFilter) return false;
      if (!q) return true;
      return (
        b.batchCode.toLowerCase().includes(q) ||
        b.productName.toLowerCase().includes(q) ||
        b.supplier.toLowerCase().includes(q)
      );
    });
  }, [batches, search, statusFilter, categoryFilter, supplierFilter]);

  const saleableBatches: SaleableBatchOption[] = React.useMemo(
    () =>
      batches
        .filter(
          (b) =>
            b.quantityRemaining > 0 &&
            (b.status === "IN_STOCK" || b.status === "PARTIALLY_SOLD"),
        )
        .map((b) => ({
          id: b.id,
          batchCode: b.batchCode,
          productName: b.productName,
          category: b.category,
          quantityRemaining: b.quantityRemaining,
          unitLandedCostPkr: Number(b.unitLandedCostPkr),
        })),
    [batches],
  );

  const summary = React.useMemo(() => {
    let inStockVal = 0;
    let inTransitVal = 0;
    let unitsLeft = 0;
    for (const b of batches) {
      unitsLeft += b.quantityRemaining;
      const val = Number(b.unitLandedCostPkr) * b.quantityRemaining;
      if (b.status === "PURCHASED_IN_TRANSIT") inTransitVal += val;
      else inStockVal += val;
    }
    return { inStockVal, inTransitVal, unitsLeft };
  }, [batches]);

  async function handleCreateBatch(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setSubmitting(true);
    try {
      const res = await createInventoryBatchAction({
        purchaseDate,
        supplier,
        productName,
        category,
        quantityPurchased: previewQty,
        unitPriceCny: unitPriceCny || null,
        exchangeRate: exchangeRate || null,
        basePricePkr: basePricePkr || "0",
        chinaDeliveryPkr: chinaDeliveryPkr || "0",
        internationalDeliveryPkr: internationalDeliveryPkr || "0",
        pakistanDeliveryPkr: pakistanDeliveryPkr || "0",
        otherExpensePkr: otherExpensePkr || "0",
        status: initialStatus,
        remarks: remarks || null,
      });
      if (!res.ok) {
        setActionError(res.error);
        return;
      }
      setAddOpen(false);
      setProductName("");
      setUnitPriceCny("");
      setBasePricePkr("");
      setRemarks("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkArrived(batchId: string) {
    setBusyId(batchId);
    setActionError(null);
    try {
      const res = await updateBatchStatusAction({
        batchId,
        status: "IN_STOCK",
      });
      if (!res.ok) setActionError(res.error);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteBatch(batchId: string) {
    setBusyId(batchId);
    setActionError(null);
    try {
      const res = await deleteInventoryBatchAction(batchId);
      if (!res.ok) setActionError(res.error);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              In-Stock Asset Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {formatPkr(summary.inStockVal)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              In-Transit Shipments Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-sky-500 tabular-nums">
              {formatPkr(summary.inTransitVal)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Remaining Units Across Lots
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {summary.unitsLeft} units
            </div>
          </CardContent>
        </Card>
      </div>

      {actionError && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">
          {actionError}
        </div>
      )}

      {/* Filter & Actions Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search MC-26-..., GPU, CPU, supplier..."
                  className="pl-9"
                />
              </div>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  {Object.entries(BATCH_STATUS_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Categories</SelectItem>
                  {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={supplierFilter} onValueChange={setSupplierFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Supplier" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Suppliers</SelectItem>
                  {suppliers.map((sup) => (
                    <SelectItem key={sup} value={sup}>
                      {sup}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isAdmin && (
              <Button onClick={() => setAddOpen(true)}>
                <PackagePlus className="h-4 w-4" /> Add Purchase Batch
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Batches Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Batch</TableHead>
                <TableHead>Product &amp; Category</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead className="text-right">CNY / Rate</TableHead>
                <TableHead className="text-right">Total Cost</TableHead>
                <TableHead className="text-right">Unit Landed</TableHead>
                <TableHead>Status</TableHead>
                {isAdmin && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((batch) => (
                <TableRow key={batch.id}>
                  <TableCell className="font-mono text-xs font-semibold whitespace-nowrap">
                    <div>{batch.batchCode}</div>
                    <div className="text-[11px] font-normal text-muted-foreground">
                      {batch.purchaseDate.slice(0, 10)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium max-w-[260px]">
                      {batch.productName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {batch.categoryLabel}
                      {batch.daysInStock > 30 && (
                        <span className="ml-2 text-amber-500 font-medium">
                          • {batch.daysInStock}d aging
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">{batch.supplier}</TableCell>
                  <TableCell className="tabular-nums whitespace-nowrap">
                    <span className="font-semibold">{batch.quantityRemaining}</span>
                    <span className="text-muted-foreground">
                      {" "}
                      / {batch.quantityPurchased}
                    </span>
                  </TableCell>
                  <TableCell className="text-right text-xs tabular-nums whitespace-nowrap">
                    {batch.unitPriceCny ? (
                      <>
                        <div>¥{batch.unitPriceCny}</div>
                        <div className="text-muted-foreground">
                          @{Number(batch.exchangeRate ?? 0).toFixed(2)}
                        </div>
                      </>
                    ) : (
                      <span className="text-muted-foreground">Local PKR</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                    {formatPkr(batch.totalBatchCostPkr)}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                    {formatPkr(batch.unitLandedCostPkr)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge variant={STATUS_BADGE_MAP[batch.status] ?? "secondary"}>
                      {BATCH_STATUS_LABELS[
                        batch.status as keyof typeof BATCH_STATUS_LABELS
                      ] ?? batch.status}
                    </Badge>
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="flex justify-end gap-1.5">
                        {batch.status === "PURCHASED_IN_TRANSIT" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === batch.id}
                            onClick={() => handleMarkArrived(batch.id)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            Mark Arrived
                          </Button>
                        )}
                        {(batch.status === "IN_STOCK" ||
                          batch.status === "PARTIALLY_SOLD") &&
                          batch.quantityRemaining > 0 && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedBatchForSale(batch.id);
                                setSaleOpen(true);
                              }}
                            >
                              <ShoppingCart className="h-3.5 w-3.5" />
                              Record Sale
                            </Button>
                          )}
                        {batch.quantityRemaining === batch.quantityPurchased && (
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={busyId === batch.id}
                            onClick={() => handleDeleteBatch(batch.id)}
                            title="Delete unused batch"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={isAdmin ? 9 : 8}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No inventory batches match your filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Batch Modal */}
      {isAdmin && (
        <>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Add New Inventory Purchase Batch</DialogTitle>
                <DialogDescription>
                  Auto-assigns the next sequential batch code (e.g., MC-26-045) and computes exact unit landed cost.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleCreateBatch} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Purchase Date</Label>
                    <Input
                      type="date"
                      required
                      value={purchaseDate}
                      onChange={(e) => setPurchaseDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Supplier</Label>
                    <Input
                      required
                      value={supplier}
                      onChange={(e) => setSupplier(e.target.value)}
                      placeholder="China (Shenzhen Direct) or Kashifa Maza"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Product Name</Label>
                    <Input
                      required
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      placeholder="e.g. NVIDIA RTX 4070 Super 12GB"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Category</Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                          <SelectItem key={k} value={k}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Live CNY-to-PKR Calculator */}
                <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-3">
                  <p className="text-xs font-semibold text-sky-500">
                    CNY-to-PKR Cost Calculator (Optional for Local Purchases)
                  </p>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="space-y-1">
                      <Label>Quantity</Label>
                      <Input
                        type="number"
                        min={1}
                        required
                        value={quantityPurchased}
                        onChange={(e) => {
                          setQuantityPurchased(e.target.value);
                          recalcBasePrice(e.target.value, unitPriceCny, exchangeRate);
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Unit Price (CNY)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={unitPriceCny}
                        onChange={(e) => {
                          setUnitPriceCny(e.target.value);
                          recalcBasePrice(quantityPurchased, e.target.value, exchangeRate);
                        }}
                        placeholder="e.g. 2150"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>CNY → PKR Rate</Label>
                      <Input
                        type="number"
                        step="0.0001"
                        value={exchangeRate}
                        onChange={(e) => {
                          setExchangeRate(e.target.value);
                          recalcBasePrice(quantityPurchased, unitPriceCny, e.target.value);
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Base Price (PKR)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        required
                        value={basePricePkr}
                        onChange={(e) => setBasePricePkr(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="space-y-1">
                    <Label>China Delivery</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={chinaDeliveryPkr}
                      onChange={(e) => setChinaDeliveryPkr(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Int&apos;l Cargo</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={internationalDeliveryPkr}
                      onChange={(e) => setInternationalDeliveryPkr(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Pakistan Delivery</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={pakistanDeliveryPkr}
                      onChange={(e) => setPakistanDeliveryPkr(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Other Expense</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={otherExpensePkr}
                      onChange={(e) => setOtherExpensePkr(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">Total Batch Cost: </span>
                    <strong className="text-sm tabular-nums">
                      {formatPkr(previewTotalCost)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Unit Landed Cost:{" "}
                    </span>
                    <strong className="text-sm text-emerald-500 tabular-nums">
                      {formatPkr(previewUnitLanded)}
                    </strong>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Initial Status</Label>
                    <Select value={initialStatus} onValueChange={setInitialStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PURCHASED_IN_TRANSIT">
                          Purchased / In-Transit
                        </SelectItem>
                        <SelectItem value="IN_STOCK">In Stock (Arrived)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Remarks</Label>
                    <Input
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Cargo tracking or lot notes"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAddOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Saving..." : "Create Purchase Batch"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          <RecordSaleModal
            open={saleOpen}
            onOpenChange={setSaleOpen}
            batches={saleableBatches}
            initialBatchId={selectedBatchForSale}
          />
        </>
      )}
    </div>
  );
}
