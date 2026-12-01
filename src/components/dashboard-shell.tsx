"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Boxes,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExcelBackupButton } from "@/components/excel-backup-button";
import { useTheme } from "@/components/theme-provider";
import { signOutAction } from "@/app/actions/auth";
import type { UserRole } from "@prisma/client";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Executive Overview", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory & Batches", icon: Boxes },
  { href: "/sales", label: "Sales & Customers", icon: ShoppingBag },
  { href: "/analytics", label: "Product Analytics", icon: BarChart3 },
  { href: "/investors", label: "Shareholders & Equity", icon: Users },
  { href: "/indirect-expenses", label: "Indirect Expenses", icon: Wallet },
];

interface DashboardShellProps {
  user: {
    name: string;
    email: string;
    role: UserRole;
  };
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardShell({
  user,
  title,
  subtitle,
  actions,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const isAdmin = user.role === "ADMIN";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-500">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight">Malak Computers</p>
            <p className="text-[11px] text-muted-foreground">
              PC Import &amp; Wholesale PK
            </p>
          </div>
        </div>

        <nav className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border p-4 space-y-3">
        <div className="rounded-lg bg-muted/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold">{user.name}</p>
            <Badge variant={isAdmin ? "info" : "warning"}>
              {isAdmin ? "ADMIN" : "VIEW ONLY"}
            </Badge>
          </div>
          <p className="mt-1 truncate text-[11px] text-muted-foreground">
            {user.email}
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>
              {isAdmin ? "Full Owner Access" : "Investor Personal Ledger"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleTheme}
            className="flex-1"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-3.5 w-3.5" /> Light
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" /> Dark
              </>
            )}
          </Button>
          <form action={signOutAction} className="flex-1">
            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="w-full text-rose-500 hover:text-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </Button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-68 bg-card border-r border-border">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-border p-2 text-foreground lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold tracking-tight sm:text-xl">
                    {title}
                  </h1>
                  {!isAdmin && (
                    <Badge variant="warning" className="hidden sm:inline-flex">
                      <Receipt className="mr-1 h-3 w-3" /> Investor View-Only
                    </Badge>
                  )}
                </div>
                {subtitle && (
                  <p className="text-xs text-muted-foreground">{subtitle}</p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && <ExcelBackupButton />}
              {actions}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-6">{children}</main>
      </div>
    </div>
  );
}
