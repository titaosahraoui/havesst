"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Search } from "lucide-react";
import { saveShippingRates } from "@/actions/admin/settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Row = { wilaya_code: number; name: string; home: number | null; desk: number | null; is_active: boolean };

const num = (s: string) => (s.trim() === "" ? null : Math.max(0, Number(s) || 0));

export function DeliveryFeesEditor({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [q, setQ] = useState("");
  const [bulkHome, setBulkHome] = useState("");
  const [bulkDesk, setBulkDesk] = useState("");
  const [pending, start] = useTransition();

  const changed = useMemo(
    () => rows.filter((r, i) => JSON.stringify(r) !== JSON.stringify(saved[i])),
    [rows, saved],
  );
  const visible = rows.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()) || String(r.wilaya_code) === q.trim());

  const update = (code: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.wilaya_code === code ? { ...r, ...patch } : r)));

  function applyToAll() {
    setRows((rs) =>
      rs.map((r) => ({
        ...r,
        home: bulkHome.trim() === "" ? r.home : num(bulkHome),
        desk: bulkDesk.trim() === "" ? r.desk : num(bulkDesk),
      })),
    );
  }

  function save() {
    start(async () => {
      const r = await saveShippingRates(changed.map((r) => ({ wilaya_code: r.wilaya_code, home: r.home, desk: r.desk, is_active: r.is_active })));
      if (r.ok) {
        setSaved(rows);
        toast.success(`${changed.length} wilaya${changed.length > 1 ? "s" : ""} updated`);
      } else toast.error(r.error);
    });
  }

  return (
    <Card className="rounded-2xl">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div>
          <CardTitle>Delivery fees (DA)</CardTitle>
          <CardDescription>Copy your courier&apos;s price list. Leave a box empty if that option isn&apos;t offered. Untick to stop delivering to a wilaya.</CardDescription>
        </div>
        <Button disabled={!changed.length || pending} onClick={save} className="rounded-full px-5">
          {pending ? "Saving…" : changed.length ? `Save ${changed.length} change${changed.length > 1 ? "s" : ""}` : "Saved"}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3 rounded-xl bg-muted/50 p-3">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a wilaya" className="h-9 bg-white pl-9" />
          </div>
          <span className="ml-auto text-sm text-muted-foreground">Set every wilaya to</span>
          <Input value={bulkHome} onChange={(e) => setBulkHome(e.target.value)} type="number" min={0} placeholder="Home" className="h-9 w-24 bg-white" />
          <Input value={bulkDesk} onChange={(e) => setBulkDesk(e.target.value)} type="number" min={0} placeholder="Desk" className="h-9 w-24 bg-white" />
          <Button variant="outline" size="sm" className="h-9 rounded-full" onClick={applyToAll} disabled={!bulkHome && !bulkDesk}>Apply</Button>
        </div>

        <div className="grid gap-x-8 md:grid-cols-2">
          {visible.map((r) => (
            <div key={r.wilaya_code} className={cn("grid grid-cols-[auto_1fr_84px_84px] items-center gap-2 border-b py-2 text-sm", !r.is_active && "opacity-50")}>
              <input
                type="checkbox"
                aria-label={`Deliver to ${r.name}`}
                checked={r.is_active}
                onChange={(e) => update(r.wilaya_code, { is_active: e.target.checked })}
                className="size-4 accent-[var(--hv-green)]"
              />
              <span><span className="mr-1.5 font-mono text-xs text-muted-foreground">{String(r.wilaya_code).padStart(2, "0")}</span>{r.name}</span>
              <input aria-label={`${r.name} home delivery fee`} type="number" min={0} placeholder="Home" value={r.home ?? ""} onChange={(e) => update(r.wilaya_code, { home: num(e.target.value) })} className="h-8 rounded-md border bg-white px-2 tabular-nums" />
              <input aria-label={`${r.name} stop-desk fee`} type="number" min={0} placeholder="Desk" value={r.desk ?? ""} onChange={(e) => update(r.wilaya_code, { desk: num(e.target.value) })} className="h-8 rounded-md border bg-white px-2 tabular-nums" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
