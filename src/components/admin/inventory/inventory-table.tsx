"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Search } from "lucide-react";
import { updateStock } from "@/actions/admin/products";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type InventoryRow = {
  id: string;
  sku: string;
  productId: string;
  product: string;
  productStatus: string;
  color: string | null;
  hex: string | null;
  size: string | null;
  stock: number;
  active: boolean;
};

const LOW = 3;

export function InventoryTable({ rows }: { rows: InventoryRow[] }) {
  const [q, setQ] = useState("");
  const [lowOnly, setLowOnly] = useState(false);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!lowOnly || (r.active && r.stock <= LOW)) &&
        (!needle || [r.sku, r.product, r.color, r.size].some((v) => v?.toLowerCase().includes(needle))),
    );
  }, [rows, q, lowOnly]);

  const lowCount = rows.filter((r) => r.active && r.stock <= LOW).length;
  const total = rows.filter((r) => r.active).reduce((n, r) => n + r.stock, 0);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Product, SKU, colour, size" className="h-10 bg-white pl-9" />
        </div>
        <button
          type="button"
          onClick={() => setLowOnly((v) => !v)}
          aria-pressed={lowOnly}
          className={cn("rounded-full px-4 py-2 text-sm font-medium", lowOnly ? "bg-amber-500 text-white" : "bg-white hover:bg-muted")}
        >
          Low stock ({lowCount})
        </button>
        <span className="ml-auto text-sm text-muted-foreground">{total} units in stock across {rows.length} variants</span>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Colour</TableHead>
              <TableHead>Size</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead className="w-40">Stock</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length ? (
              filtered.map((r) => (
                <TableRow key={r.id} className={cn(!r.active && "opacity-50")}>
                  <TableCell>
                    <Link href={`/admin/products/${r.productId}`} className="font-medium hover:underline">{r.product}</Link>
                    {r.productStatus !== "active" ? <span className="ml-2 text-xs text-muted-foreground">({r.productStatus})</span> : null}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-2">
                      {r.hex ? <span className="size-3.5 rounded-full border" style={{ backgroundColor: r.hex }} /> : null}
                      {r.color ?? "-"}
                    </span>
                  </TableCell>
                  <TableCell>{r.size ?? "-"}</TableCell>
                  <TableCell className="font-mono text-xs">{r.sku}</TableCell>
                  <TableCell><StockInput id={r.id} stock={r.stock} /></TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">Nothing matches.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

function StockInput({ id, stock }: { id: string; stock: number }) {
  const [value, setValue] = useState(String(stock));
  const [pending, start] = useTransition();

  function commit() {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0) {
      setValue(String(stock));
      return toast.error("Stock must be a whole number, 0 or more.");
    }
    if (n === stock) return;
    start(async () => {
      const r = await updateStock(id, n);
      if (r.ok) toast.success("Stock updated");
      else {
        toast.error(r.error);
        setValue(String(stock));
      }
    });
  }

  return (
    <input
      aria-label="Stock"
      type="number"
      min={0}
      value={value}
      disabled={pending}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && (e.currentTarget.blur())}
      className={cn(
        "h-9 w-24 rounded-md border bg-white px-2 tabular-nums",
        Number(value) <= LOW && "border-amber-400 bg-amber-50",
        Number(value) === 0 && "border-red-300 bg-red-50",
      )}
    />
  );
}
