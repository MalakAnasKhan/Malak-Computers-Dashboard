"use client";

import * as React from "react";
import {
  CalendarClock,
  History,
  Lock,
  PieChart as PieIcon,
  Plus,
  Shield,
  UserPlus,
  Wallet,
} from "lucide-react";
import {
  createCapitalTransactionAction,
  createEquitySnapshotAction,
  createShareholderAction,
} from "@/app/actions/investors";
import { formatPkr } from "@/lib/calculations";
import { CAPITAL_TX_LABELS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExcelBackupButton } from "@/components/excel-backup-button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface ShareholderSummary {
  id: string;
  name: string;
  isOwner: boolean;
  status: string;
  joinedDate: string;
  notes: string | null;
  currentEquityPercent: number;
  investedCapitalPkr: number;
  grossEarnedProfitPkr: number;
  indirectExpensesDeductedPkr: number;
  earnedProfitPkr: number;
  withdrawnPkr: number;
  legacyLossPkr: number;
  netLegacyBalancePkr?: number;
  availableBalancePkr: number;
}

interface EquitySnapshotItem {
  id: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  note: string | null;
  allocations: Array<{
    shareholderId: string;
    shareholderName: string;
    percentage: number;
  }>;
}

interface CapitalTxItem {
  id: string;
  date: string;
  shareholderId: string;
  shareholderName: string;
  type: string;
  amountPkr: number;
  purpose: string | null;
  remarks: string | null;
}

interface AuditLogItem {
  id: string;
  createdAt: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: unknown;
}

interface InvestorsClientProps {
  isAdmin: boolean;
  summaries: ShareholderSummary[];
  snapshots: EquitySnapshotItem[];
  transactions: CapitalTxItem[];
  auditLogs: AuditLogItem[];
}

export function InvestorsClient({
  isAdmin,
  summaries,
  snapshots,
  transactions,
  auditLogs,
}: InvestorsClientProps) {
  const todayStr = React.useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [txFilterShareholder, setTxFilterShareholder] = React.useState("ALL");
  const [txFilterType, setTxFilterType] = React.useState("ALL");

  const [txOpen, setTxOpen] = React.useState(false);
  const [shareholderOpen, setShareholderOpen] = React.useState(false);
  const [snapshotOpen, setSnapshotOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Add Capital Transaction state
  const [txDate, setTxDate] = React.useState(todayStr);
  const [txShareholderId, setTxShareholderId] = React.useState(
    summaries[0]?.id ?? "",
  );
  const [txType, setTxType] = React.useState("INVESTMENT");
  const [txAmount, setTxAmount] = React.useState("");
  const [txPurpose, setTxPurpose] = React.useState("");
  const [txRemarks, setTxRemarks] = React.useState("");

  // Add Shareholder state
  const [newName, setNewName] = React.useState("");
  const [newJoinedDate, setNewJoinedDate] = React.useState(todayStr);
  const [newNotes, setNewNotes] = React.useState("");
  const [createLogin, setCreateLogin] = React.useState(true);
  const [newEmail, setNewEmail] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");

  // New Equity Snapshot state
  const [snapDate, setSnapDate] = React.useState(todayStr);
  const [snapNote, setSnapNote] = React.useState("");
  const [snapPercents, setSnapPercents] = React.useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        summaries.map((s) => [s.id, s.currentEquityPercent.toFixed(2)]),
      ),
  );

  function openSnapshotModal() {
    setSnapPercents(
      Object.fromEntries(
        summaries.map((s) => [s.id, s.currentEquityPercent.toFixed(2)]),
      ),
    );
    setError(null);
    setSnapshotOpen(true);
  }

  const snapTotal = summaries.reduce(
    (sum, s) => sum + (Number(snapPercents[s.id] ?? 0) || 0),
    0,
  );
  const isSnapValid = Math.abs(snapTotal - 100) < 0.001;

  const filteredTxs = React.useMemo(() => {
    return transactions.filter((tx) => {
      if (txFilterShareholder !== "ALL" && tx.shareholderId !== txFilterShareholder) {
        return false;
      }
      if (txFilterType !== "ALL" && tx.type !== txFilterType) {
        return false;
      }
      return true;
    });
  }, [transactions, txFilterShareholder, txFilterType]);

  async function handleCreateTx(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await createCapitalTransactionAction({
        date: txDate,
        shareholderId: txShareholderId,
        type: txType,
        amountPkr: txAmount,
        purpose: txPurpose || null,
        remarks: txRemarks || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setTxOpen(false);
      setTxAmount("");
      setTxPurpose("");
      setTxRemarks("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateShareholder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await createShareholderAction({
        name: newName,
        joinedDate: newJoinedDate,
        notes: newNotes || null,
        createUserAccount: createLogin,
        email: createLogin ? newEmail : null,
        password: createLogin ? newPassword : null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setShareholderOpen(false);
      setNewName("");
      setNewNotes("");
      setNewEmail("");
      setNewPassword("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateSnapshot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await createEquitySnapshotAction({
        effectiveFrom: snapDate,
        note: snapNote || null,
        allocations: summaries.map((s) => ({
          shareholderId: s.id,
          percentage: snapPercents[s.id] || "0",
        })),
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setSnapshotOpen(false);
      setSnapNote("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <div className="flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-700 dark:text-sky-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            Personal Shareholder Portal: Showing only your invested capital, historical equity timeline, earned profit shares, and personal withdrawal history.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-500">
          {error}
        </div>
      )}

      {/* Admin Action Buttons */}
      {isAdmin && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <ExcelBackupButton size="default" />
          <Button variant="outline" onClick={() => setShareholderOpen(true)}>
            <UserPlus className="h-4 w-4" /> Add Investor / Shareholder
          </Button>
          <Button variant="outline" onClick={openSnapshotModal}>
            <PieIcon className="h-4 w-4" /> Update Equity Cap Table
          </Button>
          <Button onClick={() => setTxOpen(true)}>
            <Plus className="h-4 w-4" /> Add Capital / Withdrawal
          </Button>
        </div>
      )}

      {/* Shareholder Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summaries.map((sh) => (
          <Card key={sh.id} className={sh.isOwner ? "border-sky-500/40" : ""}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-bold">{sh.name}</CardTitle>
                <Badge variant={sh.isOwner ? "info" : "success"}>
                  {sh.currentEquityPercent.toFixed(2)}% Equity
                </Badge>
              </div>
              <CardDescription>
                Joined {sh.joinedDate.slice(0, 10)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Invested Capital</span>
                <span className="font-semibold tabular-nums">
                  {formatPkr(sh.investedCapitalPkr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Gross Sales Profit</span>
                <span className="font-semibold tabular-nums">
                  {formatPkr(sh.grossEarnedProfitPkr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  − Indirect Expenses Share
                </span>
                <span className="font-semibold text-rose-500 tabular-nums">
                  -{formatPkr(sh.indirectExpensesDeductedPkr)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border/60 pt-1.5">
                <span className="text-muted-foreground font-medium">
                  = Net Earned Profit
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatPkr(sh.earnedProfitPkr)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">− Total Withdrawn</span>
                <span className="font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  -{formatPkr(sh.withdrawnPkr)}
                </span>
              </div>
              {sh.netLegacyBalancePkr !== undefined && sh.netLegacyBalancePkr !== 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Legacy Net Adj.</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      sh.netLegacyBalancePkr >= 0
                        ? "text-emerald-500"
                        : "text-rose-500"
                    }`}
                  >
                    {sh.netLegacyBalancePkr >= 0 ? "+" : ""}
                    {formatPkr(sh.netLegacyBalancePkr)}
                  </span>
                </div>
              )}
              <div className="border-t border-border pt-2 flex justify-between items-center">
                <span className="font-medium">= Available to Withdraw</span>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    sh.availableBalancePkr >= 0
                      ? "text-sky-600 dark:text-sky-400"
                      : "text-rose-500"
                  }`}
                >
                  {formatPkr(sh.availableBalancePkr)}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs: Equity Timeline | Capital Ledger | Audit Logs */}
      <Tabs defaultValue="timeline">
        <TabsList>
          <TabsTrigger value="timeline">
            <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
            Historical Equity Timeline
          </TabsTrigger>
          <TabsTrigger value="ledger">
            <Wallet className="mr-1.5 h-3.5 w-3.5" />
            Capital &amp; Withdrawal Ledger ({filteredTxs.length})
          </TabsTrigger>
          {isAdmin && (
            <TabsTrigger value="audit">
              <Shield className="mr-1.5 h-3.5 w-3.5" />
              Audit Logs ({auditLogs.length})
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="timeline">
          <Card>
            <CardHeader>
              <CardTitle>Time-Bound Equity Cap Table History</CardTitle>
              <CardDescription>
                Sales automatically lock profit allocations using the equity snapshot active on the sale date. Future equity changes never alter historical profit.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {snapshots.map((snap) => {
                const isCurrent = snap.effectiveTo === null;
                const endLabel = snap.effectiveTo
                  ? new Date(
                      new Date(snap.effectiveTo).getTime() - 86_400_000,
                    )
                      .toISOString()
                      .slice(0, 10)
                  : "Present (Active)";
                return (
                  <div
                    key={snap.id}
                    className={`rounded-xl border p-4 ${
                      isCurrent
                        ? "border-sky-500/40 bg-sky-500/5"
                        : "border-border bg-muted/20"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <History className="h-4 w-4 text-sky-500" />
                        <span className="font-semibold text-sm">
                          {snap.effectiveFrom.slice(0, 10)} → {endLabel}
                        </span>
                      </div>
                      <Badge variant={isCurrent ? "info" : "secondary"}>
                        {isCurrent ? "Current Active Split" : "Historical Snapshot"}
                      </Badge>
                    </div>
                    {snap.note && (
                      <p className="text-xs text-muted-foreground mb-3">
                        {snap.note}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {snap.allocations.map((a) => (
                        <div
                          key={a.shareholderId}
                          className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs"
                        >
                          <span className="font-medium">{a.shareholderName}: </span>
                          <span className="font-bold text-sky-500 tabular-nums">
                            {a.percentage.toFixed(2)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ledger" className="space-y-4">
          {isAdmin && (
            <Card>
              <CardContent className="p-4 flex flex-wrap gap-3">
                <Select
                  value={txFilterShareholder}
                  onValueChange={setTxFilterShareholder}
                >
                  <SelectTrigger className="w-[220px]">
                    <SelectValue placeholder="Filter Shareholder" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Shareholders</SelectItem>
                    {summaries.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={txFilterType} onValueChange={setTxFilterType}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Transaction Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Types</SelectItem>
                    {Object.entries(CAPITAL_TX_LABELS).map(([k, label]) => (
                      <SelectItem key={k} value={k}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Shareholder</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Amount (PKR)</TableHead>
                    <TableHead>Purpose / Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTxs.map((tx) => {
                    const isInflow =
                      tx.type === "INVESTMENT" || tx.type === "LEGACY_INVESTMENT";
                    return (
                      <TableRow key={tx.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {tx.date.slice(0, 10)}
                        </TableCell>
                        <TableCell className="font-medium text-xs">
                          {tx.shareholderName}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              isInflow
                                ? "success"
                                : tx.type === "LEGACY_LOSS"
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {CAPITAL_TX_LABELS[
                              tx.type as keyof typeof CAPITAL_TX_LABELS
                            ] ?? tx.type}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className={`text-right font-semibold tabular-nums whitespace-nowrap ${
                            isInflow
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {isInflow ? "+" : "-"}
                          {formatPkr(tx.amountPkr)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {tx.purpose || tx.remarks || "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filteredTxs.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-8 text-center text-muted-foreground"
                      >
                        No capital transactions recorded.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {isAdmin && (
          <TabsContent value="audit">
            <Card>
              <CardHeader>
                <CardTitle>System Audit Trail</CardTitle>
                <CardDescription>
                  Immutable log of inventory, sale, cap table, and capital mutations
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Actor</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Entity</TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {log.createdAt.slice(0, 19).replace("T", " ")}
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          {log.actorName}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{log.action}</Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {log.entityType}
                        </TableCell>
                        <TableCell className="max-w-xs truncate font-mono text-[11px] text-muted-foreground">
                          {log.details ? JSON.stringify(log.details) : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Admin Modals */}
      {isAdmin && (
        <>
          <Dialog open={txOpen} onOpenChange={setTxOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Record Capital / Withdrawal Transaction</DialogTitle>
                <DialogDescription>
                  Logs an investment injection, profit withdrawal, or legacy adjustment.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateTx} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Date</Label>
                    <Input
                      type="date"
                      required
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Shareholder</Label>
                    <Select
                      value={txShareholderId}
                      onValueChange={setTxShareholderId}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {summaries.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Transaction Type</Label>
                    <Select value={txType} onValueChange={setTxType}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(CAPITAL_TX_LABELS).map(([k, label]) => (
                          <SelectItem key={k} value={k}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Amount (PKR)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      required
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label>Purpose</Label>
                  <Input
                    value={txPurpose}
                    onChange={(e) => setTxPurpose(e.target.value)}
                    placeholder="e.g. November profit payout via Raast"
                  />
                </div>

                <div className="space-y-1">
                  <Label>Remarks</Label>
                  <Input
                    value={txRemarks}
                    onChange={(e) => setTxRemarks(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setTxOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Saving..." : "Save Transaction"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={shareholderOpen} onOpenChange={setShareholderOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Investor / Shareholder</DialogTitle>
                <DialogDescription>
                  Creates a shareholder profile (e.g. Ali) and optionally provisions a View-Only Investor login account.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateShareholder} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Shareholder Name</Label>
                    <Input
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Ali"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Joined Date</Label>
                    <Input
                      type="date"
                      required
                      value={newJoinedDate}
                      onChange={(e) => setNewJoinedDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label>Notes</Label>
                  <Input
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="e.g. 4% equity investor"
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <p className="text-xs font-medium">
                      Provision Investor Portal Login
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      View-only RBAC account scoped to this shareholder
                    </p>
                  </div>
                  <Switch
                    checked={createLogin}
                    onCheckedChange={setCreateLogin}
                  />
                </div>

                {createLogin && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Login Email</Label>
                      <Input
                        type="email"
                        required={createLogin}
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                        placeholder="ali@malakcomputers.pk"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Initial Password (min 8 chars)</Label>
                      <Input
                        type="password"
                        minLength={8}
                        required={createLogin}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShareholderOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Creating..." : "Create Shareholder"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={snapshotOpen} onOpenChange={setSnapshotOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Equity Cap Table Snapshot</DialogTitle>
                <DialogDescription>
                  Sets new ownership percentages effective from the chosen date onward. Historical sales remain locked to their original snapshot.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateSnapshot} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Effective From Date</Label>
                    <Input
                      type="date"
                      required
                      value={snapDate}
                      onChange={(e) => setSnapDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Reason / Note</Label>
                    <Input
                      value={snapNote}
                      onChange={(e) => setSnapNote(e.target.value)}
                      placeholder="e.g. Ali joined with 4% equity"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Equity Allocations</span>
                    <Badge variant={isSnapValid ? "success" : "danger"}>
                      Total: {snapTotal.toFixed(2)}% / 100.00%
                    </Badge>
                  </div>

                  {summaries.map((sh) => (
                    <div
                      key={sh.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="text-sm">{sh.name}</span>
                      <div className="flex items-center gap-1.5 w-32">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          value={snapPercents[sh.id] ?? "0"}
                          onChange={(e) =>
                            setSnapPercents((prev) => ({
                              ...prev,
                              [sh.id]: e.target.value,
                            }))
                          }
                        />
                        <span className="text-xs text-muted-foreground">%</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSnapshotOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting || !isSnapValid}>
                    {submitting ? "Saving..." : "Activate New Equity Split"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
