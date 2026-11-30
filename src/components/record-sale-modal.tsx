"use client";

import * as React from "react";
import { Plus, Split, Trash2 } from "lucide-react";
import { createSaleAction, createSplitComboSaleAction } from "@/app/actions/sales";
import { formatPkr, getMarginTier } from "@/lib/calculations";
import { KNOWN_SHOPS, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Switch } from "@/components/ui/switch";

export interface SaleableBatchOption {
  id: string;
  batchCode: string;
  productName: string;
  category: string;
  quantityRemaining: number;
  unitLandedCostPkr: number;
}

interface RecordSaleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  batches: SaleableBatchOption[];
  initialBatchId?: string | null;
}

interface SplitRow {
  itemDescriptionOverride: string;
  cogsAllocatedPkr: string;
  sellingPriceTotalPkr: string;
  customerDeliveryPkr: string;
  amountReceivedPkr: string;
  paymentMethod: string;
  customerName: string;
  shopName: string;
  customerPhone: string;
  customerCity: string;
}

export function RecordSaleModal({
  open,
  onOpenChange,
  batches,
  initialBatchId,
}: RecordSaleModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Record Sale &amp; Allocate Equity Profit</DialogTitle>
          <DialogDescription>
            Automatically deducts stock, calculates COGS &amp; margin, and snapshots active shareholder profit shares on the sale date.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <RecordSaleForm
            key={initialBatchId || "default"}
            onOpenChange={onOpenChange}
            batches={batches}
            initialBatchId={initialBatchId}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function RecordSaleForm({
  onOpenChange,
  batches,
  initialBatchId,
}: Omit<RecordSaleModalProps, "open">) {
  const todayStr = React.useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [batchId, setBatchId] = React.useState(
    initialBatchId || batches[0]?.id || "",
  );
  const [saleDate, setSaleDate] = React.useState(todayStr);
  const [splitMode, setSplitMode] = React.useState(false);

  // Standard Sale state
  const [quantitySold, setQuantitySold] = React.useState("1");
  const [itemDescriptionOverride, setItemDescriptionOverride] = React.useState("");
  const [sellingPriceTotalPkr, setSellingPriceTotalPkr] = React.useState("");
  const [customerDeliveryPkr, setCustomerDeliveryPkr] = React.useState("0");
  const [amountReceivedPkr, setAmountReceivedPkr] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState("ONLINE_TRANSFER");
  const [customerName, setCustomerName] = React.useState("");
  const [shopName, setShopName] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [customerCity, setCustomerCity] = React.useState("");
  const [remarks, setRemarks] = React.useState("");

  // Split Combo rows
  const [splitRows, setSplitRows] = React.useState<SplitRow[]>([
    {
      itemDescriptionOverride: "",
      cogsAllocatedPkr: "",
      sellingPriceTotalPkr: "",
      customerDeliveryPkr: "0",
      amountReceivedPkr: "",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "",
      shopName: "",
      customerPhone: "",
      customerCity: "",
    },
    {
      itemDescriptionOverride: "",
      cogsAllocatedPkr: "",
      sellingPriceTotalPkr: "",
      customerDeliveryPkr: "0",
      amountReceivedPkr: "",
      paymentMethod: "ONLINE_TRANSFER",
      customerName: "",
      shopName: "",
      customerPhone: "",
      customerCity: "",
    },
  ]);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const selectedBatch = batches.find((b) => b.id === batchId);

  const qtyNum = Math.max(0, Number.parseInt(quantitySold || "0", 10) || 0);
  const estimatedCogs = selectedBatch ? selectedBatch.unitLandedCostPkr * qtyNum : 0;
  const sellNum = Number(sellingPriceTotalPkr || 0);
  const deliveryNum = Number(customerDeliveryPkr || 0);
  const estimatedProfit = sellNum - estimatedCogs - deliveryNum;
  const estimatedMargin = sellNum > 0 ? (estimatedProfit / sellNum) * 100 : 0;
  const marginTier = getMarginTier(estimatedMargin);

  const splitAllocatedTotal = splitRows.reduce(
    (sum, r) => sum + (Number(r.cogsAllocatedPkr) || 0),
    0,
  );

  function autoSplitCogsByPrice() {
    if (!selectedBatch) return;
    const totalUnitCost = selectedBatch.unitLandedCostPkr;
    const totalPrices = splitRows.reduce(
      (sum, r) => sum + (Number(r.sellingPriceTotalPkr) || 0),
      0,
    );
    let assigned = 0;
    const updated = splitRows.map((row, idx) => {
      if (idx === splitRows.length - 1) {
        const rem = Math.max(0, Math.round((totalUnitCost - assigned) * 100) / 100);
        return { ...row, cogsAllocatedPkr: rem.toFixed(2) };
      }
      const weight =
        totalPrices > 0
          ? (Number(row.sellingPriceTotalPkr) || 0) / totalPrices
          : 1 / splitRows.length;
      const share = Math.round(totalUnitCost * weight * 100) / 100;
      assigned += share;
      return { ...row, cogsAllocatedPkr: share.toFixed(2) };
    });
    setSplitRows(updated);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (!splitMode) {
        const res = await createSaleAction({
          saleDate,
          inventoryBatchId: batchId,
          itemDescriptionOverride: itemDescriptionOverride || null,
          isSplitComponent: false,
          quantitySold: qtyNum,
          sellingPriceTotalPkr,
          customerDeliveryPkr: customerDeliveryPkr || "0",
          amountReceivedPkr: amountReceivedPkr || "0",
          paymentMethod,
          customerName,
          shopName: shopName || null,
          customerPhone: customerPhone || null,
          customerCity: customerCity || null,
          remarks: remarks || null,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
      } else {
        const res = await createSplitComboSaleAction({
          saleDate,
          inventoryBatchId: batchId,
          components: splitRows.map((r) => ({
            ...r,
            customerDeliveryPkr: r.customerDeliveryPkr || "0",
            amountReceivedPkr: r.amountReceivedPkr || "0",
            shopName: r.shopName || null,
            customerPhone: r.customerPhone || null,
            customerCity: r.customerCity || null,
          })),
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
      }
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {batches.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No in-stock inventory batches available. Mark an in-transit batch as In Stock first.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">
                {error}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Inventory Batch</Label>
                <Select value={batchId} onValueChange={setBatchId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select batch" />
                  </SelectTrigger>
                  <SelectContent>
                    {batches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.batchCode} — {b.productName} ({b.quantityRemaining} left)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Sale Date</Label>
                <Input
                  type="date"
                  required
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                />
              </div>
            </div>

            {selectedBatch && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
                <div>
                  <span className="text-muted-foreground">Unit Landed Cost: </span>
                  <strong className="tabular-nums">
                    {formatPkr(selectedBatch.unitLandedCostPkr)}
                  </strong>
                  <span className="mx-2 text-muted-foreground">•</span>
                  <span className="text-muted-foreground">Available: </span>
                  <strong>{selectedBatch.quantityRemaining} units</strong>
                </div>

                <div className="flex items-center gap-2">
                  <Split className="h-3.5 w-3.5 text-sky-500" />
                  <Label htmlFor="split-combo-toggle" className="cursor-pointer">
                    Split Combo Across Buyers
                  </Label>
                  <Switch
                    id="split-combo-toggle"
                    checked={splitMode}
                    onCheckedChange={setSplitMode}
                  />
                </div>
              </div>
            )}

            {!splitMode ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Quantity Sold</Label>
                    <Input
                      type="number"
                      min={1}
                      max={selectedBatch?.quantityRemaining ?? 999}
                      required
                      value={quantitySold}
                      onChange={(e) => setQuantitySold(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Item Description Override (Optional)</Label>
                    <Input
                      value={itemDescriptionOverride}
                      onChange={(e) => setItemDescriptionOverride(e.target.value)}
                      placeholder="Leave blank to use batch product name"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Selling Price Total (PKR)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      required
                      value={sellingPriceTotalPkr}
                      onChange={(e) => {
                        setSellingPriceTotalPkr(e.target.value);
                        if (!amountReceivedPkr || amountReceivedPkr === sellingPriceTotalPkr) {
                          setAmountReceivedPkr(e.target.value);
                        }
                      }}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Customer Delivery (PKR)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={customerDeliveryPkr}
                      onChange={(e) => setCustomerDeliveryPkr(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Amount Received (PKR)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      required
                      value={amountReceivedPkr}
                      onChange={(e) => setAmountReceivedPkr(e.target.value)}
                    />
                  </div>
                </div>

                {/* Live Profitability Preview */}
                <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Calculated COGS</p>
                    <p className="mt-0.5 font-semibold tabular-nums">
                      {formatPkr(estimatedCogs)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Net Profit</p>
                    <p
                      className={`mt-0.5 font-semibold tabular-nums ${
                        estimatedProfit >= 0 ? "text-emerald-500" : "text-rose-500"
                      }`}
                    >
                      {formatPkr(estimatedProfit)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Margin %</p>
                    <div className="mt-0.5">
                      <Badge
                        variant={
                          marginTier === "high"
                            ? "success"
                            : marginTier === "medium"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {estimatedMargin.toFixed(2)}%
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Customer Name</Label>
                    <Input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Hamza Tariq"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Payment Method</Label>
                    <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(PAYMENT_METHOD_LABELS).map(([k, label]) => (
                          <SelectItem key={k} value={k}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Shop Name (Optional — Quick Select or Type)</Label>
                  <Input
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Crown Computers"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {KNOWN_SHOPS.map((shop) => (
                      <button
                        key={shop}
                        type="button"
                        onClick={() => setShopName(shop)}
                        className="rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[11px] hover:bg-muted cursor-pointer"
                      >
                        {shop}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Phone Number</Label>
                    <Input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+92-300-XXXXXXX"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>City</Label>
                    <Input
                      value={customerCity}
                      onChange={(e) => setCustomerCity(e.target.value)}
                      placeholder="Lahore / Islamabad / Karachi"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Remarks</Label>
                  <Input
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Dispatch tracking or warranty notes"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs">
                  <span>
                    Target Combo Unit Cost:{" "}
                    <strong>
                      {formatPkr(selectedBatch?.unitLandedCostPkr ?? 0)}
                    </strong>{" "}
                    • Allocated:{" "}
                    <strong className="tabular-nums">
                      {formatPkr(splitAllocatedTotal)}
                    </strong>
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={autoSplitCogsByPrice}
                    >
                      Auto-Allocate Cost by Price
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setSplitRows((prev) => [
                          ...prev,
                          {
                            itemDescriptionOverride: "",
                            cogsAllocatedPkr: "",
                            sellingPriceTotalPkr: "",
                            customerDeliveryPkr: "0",
                            amountReceivedPkr: "",
                            paymentMethod: "ONLINE_TRANSFER",
                            customerName: "",
                            shopName: "",
                            customerPhone: "",
                            customerCity: "",
                          },
                        ])
                      }
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Component
                    </Button>
                  </div>
                </div>

                {splitRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-border p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">
                        Component #{idx + 1}
                      </span>
                      {splitRows.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSplitRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-500 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <Input
                        required
                        placeholder="Component (e.g. Ryzen 7 7800X3D)"
                        value={row.itemDescriptionOverride}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, itemDescriptionOverride: e.target.value }
                                : r,
                            ),
                          )
                        }
                      />
                      <Input
                        type="number"
                        step="0.01"
                        required
                        placeholder="Allocated COGS (PKR)"
                        value={row.cogsAllocatedPkr}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, cogsAllocatedPkr: e.target.value }
                                : r,
                            ),
                          )
                        }
                      />
                      <Input
                        type="number"
                        step="0.01"
                        required
                        placeholder="Selling Price (PKR)"
                        value={row.sellingPriceTotalPkr}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? {
                                    ...r,
                                    sellingPriceTotalPkr: e.target.value,
                                    amountReceivedPkr:
                                      r.amountReceivedPkr || e.target.value,
                                  }
                                : r,
                            ),
                          )
                        }
                      />
                    </div>

                    <div className="grid gap-2 sm:grid-cols-4">
                      <Input
                        required
                        placeholder="Customer Name"
                        value={row.customerName}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, customerName: e.target.value } : r,
                            ),
                          )
                        }
                      />
                      <Input
                        placeholder="Shop Name"
                        value={row.shopName}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, shopName: e.target.value } : r,
                            ),
                          )
                        }
                      />
                      <Input
                        type="number"
                        step="0.01"
                        required
                        placeholder="Received (PKR)"
                        value={row.amountReceivedPkr}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r, i) =>
                              i === idx
                                ? { ...r, amountReceivedPkr: e.target.value }
                                : r,
                            ),
                          )
                        }
                      />
                      <Input
                        placeholder="City"
                        value={row.customerCity}
                        onChange={(e) =>
                          setSplitRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, customerCity: e.target.value } : r,
                            ),
                          )
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? "Recording..."
                  : splitMode
                    ? "Save Split Combo Sales"
                    : "Record Sale"}
              </Button>
            </div>
          </form>
        )}
    </>
  );
}
