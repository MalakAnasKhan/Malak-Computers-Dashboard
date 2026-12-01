"use client";

import * as React from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ExcelBackupButtonProps {
  variant?: "default" | "outline" | "secondary";
  size?: "default" | "sm";
  label?: string;
}

export function ExcelBackupButton({
  variant = "outline",
  size = "sm",
  label = "Download Excel Backup (.xlsx)",
}: ExcelBackupButtonProps) {
  const [downloading, setDownloading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleDownload() {
    setError(null);
    setDownloading(true);
    try {
      const res = await fetch("/api/export/excel", { method: "GET" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || `Export failed (${res.status})`);
      }

      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const today = new Date().toISOString().slice(0, 10);
      const filename = match?.[1] || `Malak-Computers-Backup-${today}.xlsx`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export backup");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end">
      <Button
        type="button"
        variant={variant}
        size={size}
        disabled={downloading}
        onClick={handleDownload}
      >
        {downloading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Generating .xlsx...
          </>
        ) : (
          <>
            <Download className="h-3.5 w-3.5 text-emerald-500" />
            {label}
          </>
        )}
      </Button>
      {error && <span className="mt-1 text-[11px] text-rose-500">{error}</span>}
    </div>
  );
}
