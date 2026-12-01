"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronRight,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  createIndirectExpenseAction,
  deleteIndirectExpenseAction,
  toggleIndirectExpenseDeductibleAction,
  updateIndirectExpenseAction,
} from "@/app/actions/expenses";
import { formatPkr } from "@/lib/calculations";
import {
  INDIRECT_EXPENSE_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import { ExcelBackupButton } from "@/components/excel-backup-button";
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ExpenseAllocationItem {
  shareholderId: string;
  shareholderName: string;
  isOwner: boolean;
  percentage: number;
  deductedAmountPkr: number;
}

interface IndirectExpenseItem {
  id: string;
  expenseCode: string;
  date: string;
  title: string;
  category: string;
  categoryLabel: string;
  amountPkr: number;
  paymentMethod: string;
  paymentMethodLabel: string;
  deductFromProfit: boolean;
  notes: string | null;
  allocations: ExpenseAllocationItem[];
}

interface IndirectExpensesClientProps {
  isAdmin: boolean;
  expenses: IndirectExpenseItem[];
  kpis: {
    allTimeTotal: number;
    allTimeDeductibleTotal: number;
    nonDeductibleTotal: number;
    thisMonthTotal: number;
    topCategoryLabel: string;
    topCategoryAmount: number;
    ownerShareDeducted: number | null;
    investorShareDeducted: number | null;
    yourShareDeducted: number;
  };
}

export function IndirectExpensesClient({
  isAdmin,
  expenses,
  kpis,
}: IndirectExpensesClientProps) {
  const todayStr = React.useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("ALL");
  const [monthFilter, setMonthFilter] = React.useState("ALL");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] =
    React.useState<IndirectExpenseItem | null>(null);

  const [date, setDate] = React.useState(todayStr);
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState("FOOD_REFRESHMENTS");
  const [amountPkr, setAmountPkr] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState("CASH_IN_HAND");
  const [deductFromProfit, setDeductFromProfit] = React.useState(true);
  const [notes, setNotes] = React.useState("");

  const [submitting, setSubmitting] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const availableMonths = React.useMemo(
    () =>
      Array.from(new Set(expenses.map((e) => e.date.slice(0, 7)))).sort((a, b) =>
        b.localeCompare(a),
      ),
    [expenses],
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (categoryFilter !== "ALL" && e.category !== categoryFilter) return false;
      if (monthFilter !== "ALL" && e.date.slice(0, 7) !== monthFilter) return false;
      if (!q) return true;
      return (
        e.expenseCode.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.categoryLabel.toLowerCase().includes(q) ||
        (e.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [expenses, search, categoryFilter, monthFilter]);

  function openCreateModal() {
    setEditingExpense(null);
    setDate(todayStr);
    setTitle("");
    setCategory("FOOD_REFRESHMENTS");
    setAmountPkr("");
    setPaymentMethod("CASH_IN_HAND");
    setDeductFromProfit(true);
    setNotes("");
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(exp: IndirectExpenseItem) {
    setEditingExpense(exp);
    setDate(exp.date.slice(0, 10));
    setTitle(exp.title);
    setCategory(exp.category);
    setAmountPkr(String(exp.amountPkr));
    setPaymentMethod(exp.paymentMethod);
    setDeductFromProfit(exp.deductFromProfit);
    setNotes(exp.notes ?? "");
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = editingExpense
        ? await updateIndirectExpenseAction({
            expenseId: editingExpense.id,
            date,
            title,
            category,
            amountPkr,
            paymentMethod,
            deductFromProfit,
            notes: notes || null,
          })
        : await createIndirectExpenseAction({
            date,
            title,
            category,
            amountPkr,
            paymentMethod,
            deductFromProfit,
            notes: notes || null,
          });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(expId: string) {
    setBusyId(expId);
    setError(null);
    try {
      const res = await toggleIndirectExpenseDeductibleAction(expId);
      if (!res.ok) setError(res.error);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(expId: string) {
    setBusyId(expId);
    setError(null);
    try {
      const res = await deleteIndirectExpenseAction(expId);
      if (!res.ok) setError(res.error);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <div className="flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-700 dark:text-sky-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Investor Read-Only View: Showing indirect business expenses and the exact deduction applied to your personal profit share based on the equity active on each expense date.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Total Indirect Expenses (All-Time)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {formatPkr(kpis.allTimeTotal)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Deductible: {formatPkr(kpis.allTimeDeductibleTotal)} • Non-deductible:{" "}
              {formatPkr(kpis.nonDeductibleTotal)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              This Month&apos;s Indirect Expenses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500 tabular-nums">
              {formatPkr(kpis.thisMonthTotal)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Current calendar month total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Top Expense Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold truncate">
              {kpis.topCategoryLabel}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Total spend: {formatPkr(kpis.topCategoryAmount)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              {isAdmin
                ? "Owner vs. Investor Share Deducted"
                : "Your Deducted Overhead Share"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isAdmin ? (
              <>
                <div className="text-xl font-bold tabular-nums">
                  {formatPkr(kpis.ownerShareDeducted ?? 0)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  Owner share • Investors:{" "}
                  {formatPkr(kpis.investorShareDeducted ?? 0)}
                </p>
              </>
            ) : (
              <>
                <div className="text-2xl font-bold text-rose-500 tabular-nums">
                  -{formatPkr(kpis.yourShareDeducted)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Deducted from your gross sales profit
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">
          {error}
        </div>
      )}

      {/* Filter & Actions */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search EXP-26-..., title, notes..."
                className="pl-9"
              />
            </div>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Categories</SelectItem>
                {Object.entries(INDIRECT_EXPENSE_CATEGORY_LABELS).map(
                  ([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>

            <Select value={monthFilter} onValueChange={setMonthFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Month" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Months</SelectItem>
                {availableMonths.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <ExcelBackupButton />
              <Button onClick={openCreateModal}>
                <Plus className="h-4 w-4" /> Add Indirect Expense
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Expenses Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>Code &amp; Date</TableHead>
                <TableHead>Expense Description</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Profit Deduction</TableHead>
                <TableHead className="text-right">
                  {isAdmin ? "Shareholders Split" : "Your Deduction"}
                </TableHead>
                {isAdmin && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((exp) => {
                const isExpanded = expandedId === exp.id;
                return (
                  <React.Fragment key={exp.id}>
                    <TableRow>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : exp.id)
                          }
                          className="rounded p-1 hover:bg-muted cursor-pointer"
                          title="Toggle shareholder deduction breakdown"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </button>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold">
                          {exp.expenseCode}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {exp.date.slice(0, 10)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-sm">{exp.title}</div>
                        {exp.notes && (
                          <div className="text-xs text-muted-foreground">
                            {exp.notes}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{exp.categoryLabel}</Badge>
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {exp.paymentMethodLabel}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                        {formatPkr(exp.amountPkr)}
                      </TableCell>
                      <TableCell>
                        {isAdmin ? (
                          <div className="flex items-center gap-2">
                            <Switch
                              disabled={busyId === exp.id}
                              checked={exp.deductFromProfit}
                              onCheckedChange={() => handleToggle(exp.id)}
                            />
                            <span className="text-xs text-muted-foreground">
                              {exp.deductFromProfit ? "Deducted" : "Excluded"}
                            </span>
                          </div>
                        ) : (
                          <Badge
                            variant={
                              exp.deductFromProfit ? "warning" : "secondary"
                            }
                          >
                            {exp.deductFromProfit ? "Deducted" : "Excluded"}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums whitespace-nowrap">
                        {isAdmin ? (
                          <span className="text-muted-foreground">
                            {exp.allocations.length} shareholders
                          </span>
                        ) : exp.allocations[0] ? (
                          <span className="font-semibold text-rose-500">
                            -{formatPkr(exp.allocations[0].deductedAmountPkr)} (
                            {exp.allocations[0].percentage}%)
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right whitespace-nowrap">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={busyId === exp.id}
                              onClick={() => openEditModal(exp)}
                              title="Edit indirect expense"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              disabled={busyId === exp.id}
                              onClick={() => handleDelete(exp.id)}
                              title="Delete indirect expense"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                    {isExpanded && (
                      <TableRow className="bg-muted/30">
                        <TableCell colSpan={isAdmin ? 9 : 8} className="p-3">
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <span className="font-semibold text-muted-foreground">
                              Equity Deductions (Snapshot on{" "}
                              {exp.date.slice(0, 10)}):
                            </span>
                            {exp.allocations.map((a) => (
                              <div
                                key={a.shareholderId}
                                className="rounded-lg border border-border bg-card px-3 py-1.5"
                              >
                                <span className="font-medium">
                                  {a.shareholderName} ({a.percentage.toFixed(2)}
                                  %):{" "}
                                </span>
                                <span className="font-bold text-rose-500 tabular-nums">
                                  -{formatPkr(a.deductedAmountPkr)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={isAdmin ? 9 : 8}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No indirect expenses match your filter criteria.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add / Edit Indirect Expense Modal */}
      {isAdmin && (
        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingExpense
                  ? `Edit Indirect Expense (${editingExpense.expenseCode})`
                  : "Record Indirect Business Expense"}
              </DialogTitle>
              <DialogDescription>
                Automatically snapshots deductions across shareholders active on the chosen expense date.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Date</Label>
                  <Input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(INDIRECT_EXPENSE_CATEGORY_LABELS).map(
                        ([k, label]) => (
                          <SelectItem key={k} value={k}>
                            {label}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label>Expense Title</Label>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. WeChat CNY exchange fee / Team lunch"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Amount (PKR)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    required
                    value={amountPkr}
                    onChange={(e) => setAmountPkr(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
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

              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <p className="text-xs font-medium">
                    Deduct from Shareholder Net Profit
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Splits cost by equity % active on the expense date
                  </p>
                </div>
                <Switch
                  checked={deductFromProfit}
                  onCheckedChange={setDeductFromProfit}
                />
              </div>

              <div className="space-y-1">
                <Label>Notes (Optional)</Label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Receipt reference or details"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting
                    ? "Saving..."
                    : editingExpense
                      ? "Update Expense"
                      : "Save Indirect Expense"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
