"use client";

import { DownloadIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { downloadTransactionsCsv } from "@/hooks/useFinance";
import { monthRange } from "@/lib/month";

export function ExportDialog({ month }: { month: string }) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState(() => monthRange(month));
  const [busy, setBusy] = useState(false);
  const invalid = !range.from || !range.to || range.from > range.to;

  async function handleExport() {
    setBusy(true);
    try {
      await downloadTransactionsCsv(range.from, range.to);
      toast.success("CSV downloaded");
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setRange(monthRange(month));
          setOpen(true);
        }}
      >
        <DownloadIcon /> Export
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Export to CSV</DialogTitle>
            <DialogDescription>Download every transaction between two dates. Opens in Excel or Google Sheets.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From" htmlFor="export-from">
              <Input id="export-from" type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
            </Field>
            <Field
              label="To"
              htmlFor="export-to"
              error={range.from && range.to && range.from > range.to ? "'To' must be on or after 'From'." : undefined}
            >
              <Input id="export-to" type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleExport} disabled={invalid || busy}>
              <DownloadIcon /> {busy ? "Preparing…" : "Download"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
