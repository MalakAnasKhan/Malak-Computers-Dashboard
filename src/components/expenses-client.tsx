"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  createGeneralExpenseAction,
  deleteGeneralExpenseAction,
  toggleGeneralExpenseDeductibleAction,
} from "@/app/actions/expenses";
import { formatPkr } from "@/lib/calculations";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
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

interface ExpenseItem {
  id: string;
  date: string;
  title: string;
  category: string;
  amountPkr: number;
  deductFromProfit: boolean;
  remarks: string | null;
}

interface ExpensesClientProps {
  expenses: ExpenseItem[];
  deductibleTotal: number;
  nonDeductibleTotal: number;
  isAdmin: boolean;
}

export function ExpensesClient({
  expenses,
  deductibleTotal,
  nonDeductibleTotal,
  isAdmin,
}: ExpensesClientProps) {
  const todayStr = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [open, setOpen] = React.useState(false);
  const [date, setDate] = React.useState(todayStr);
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<string>(EXPENSE_CATEGORIES[0]);
  const [amountPkr, setAmountPkr] = React.useState("");
  const [deductFromProfit, setDeductFromProfit] = React.useState(true);
  const [remarks, setRemarks] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await createGeneralExpenseAction({
        date,
        title,
        category,
        amountPkr,
        deductFromProfit,
        remarks: remarks || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      setTitle("");
      setAmountPkr("");
      setRemarks("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Deductible Business Overhead
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500 tabular-nums">
              {formatPkr(deductibleTotal)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Deducted from adjusted distributable profit
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Non-Deductible / Internal Capex
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
              {formatPkr(nonDeductibleTotal)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Excluded from monthly distributable profit deductions
            </p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">
          {error}
        </div>
      )}

      <div className="flex justify-end">
        {isAdmin && (
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Add Overhead Expense
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Expense Description</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Deduct from Profit</TableHead>
                {isAdmin && <TableHead className="text-right">Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {expenses.map((exp) => (
                <TableRow key={exp.id}>
                  <TableCell className="text-xs whitespace-nowrap">
                    {exp.date.slice(0, 10)}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-sm">{exp.title}</div>
                    {exp.remarks && (
                      <div className="text-xs text-muted-foreground">
                        {exp.remarks}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{exp.category}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                    {formatPkr(exp.amountPkr)}
                  </TableCell>
                  <TableCell>
                    {isAdmin ? (
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={exp.deductFromProfit}
                          onCheckedChange={() =>
                            toggleGeneralExpenseDeductibleAction(exp.id)
                          }
                        />
                        <span className="text-xs text-muted-foreground">
                          {exp.deductFromProfit ? "Deductible" : "Excluded"}
                        </span>
                      </div>
                    ) : (
                      <Badge
                        variant={exp.deductFromProfit ? "warning" : "secondary"}
                      >
                        {exp.deductFromProfit ? "Deductible" : "Excluded"}
                      </Badge>
                    )}
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteGeneralExpenseAction(exp.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {isAdmin && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Record General Business Expense</DialogTitle>
              <DialogDescription>
                Track packaging, local logistics, or RMA costs with a profit deduction toggle.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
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
                      {EXPENSE_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label>Title</Label>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Anti-static packaging rolls"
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

              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <p className="text-xs font-medium">
                    Deduct from Distributable Monthly Profit
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    When enabled, reduces adjusted net profit on Executive Overview
                  </p>
                </div>
                <Switch
                  checked={deductFromProfit}
                  onCheckedChange={setDeductFromProfit}
                />
              </div>

              <div className="space-y-1">
                <Label>Remarks</Label>
                <Input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Saving..." : "Save Expense"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
