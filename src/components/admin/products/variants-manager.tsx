"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { addColourway, deleteVariant, saveVariant } from "@/actions/admin/products";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type VariantRow = {
  id: string;
  sku: string;
  color_name: string | null;
  color_hex: string | null;
  size: string | null;
  price: number | null; // DA
  stock: number;
  is_active: boolean;
};

export function VariantsManager({ productId, skuPrefix, variants }: { productId: string; skuPrefix: string; variants: VariantRow[] }) {
  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle>Sizes, colours &amp; stock</CardTitle>
        <CardDescription>Each colour × size is one variant with its own stock. Leave the price empty to use the product price.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {variants.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="pb-2 font-medium">Colour</th>
                  <th className="pb-2 font-medium">Size</th>
                  <th className="pb-2 font-medium">SKU</th>
                  <th className="pb-2 font-medium">Price (DA)</th>
                  <th className="pb-2 font-medium">Stock</th>
                  <th className="pb-2 font-medium">On sale</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => <VariantEditRow key={v.id} productId={productId} variant={v} />)}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No variants yet. Add a colourway below. Customers can&apos;t order a product without one.</p>
        )}
        <ColourwayForm productId={productId} skuPrefix={skuPrefix} />
      </CardContent>
    </Card>
  );
}

function VariantEditRow({ productId, variant }: { productId: string; variant: VariantRow }) {
  const [v, setV] = useState(variant);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(variant);
  const cell = "h-9 rounded-md border border-input bg-white px-2";

  function save() {
    start(async () => {
      const r = await saveVariant(productId, v.id, {
        sku: v.sku,
        color_name: v.color_name ?? "",
        color_hex: v.color_hex ?? "",
        size: v.size ?? "",
        price: v.price,
        stock: v.stock,
        is_active: v.is_active,
      });
      if (r.ok) toast.success(`${v.sku} saved`);
      else toast.error(r.error);
    });
  }

  return (
    <tr className={cn("border-t", !v.is_active && "opacity-60")}>
      <td className="py-2 pr-2">
        <div className="flex items-center gap-2">
          <input type="color" aria-label="Colour" value={v.color_hex ?? "#cccccc"} onChange={(e) => setV({ ...v, color_hex: e.target.value })} className="size-9 cursor-pointer rounded-md border bg-white p-0.5" />
          <input aria-label="Colour name" value={v.color_name ?? ""} onChange={(e) => setV({ ...v, color_name: e.target.value })} className={cn(cell, "w-32")} />
        </div>
      </td>
      <td className="py-2 pr-2"><input aria-label="Size" value={v.size ?? ""} onChange={(e) => setV({ ...v, size: e.target.value })} className={cn(cell, "w-20")} /></td>
      <td className="py-2 pr-2"><input aria-label="SKU" value={v.sku} onChange={(e) => setV({ ...v, sku: e.target.value.toUpperCase() })} className={cn(cell, "w-44 font-mono text-xs")} /></td>
      <td className="py-2 pr-2">
        <input aria-label="Price override" type="number" min={0} placeholder="Product price" value={v.price ?? ""} onChange={(e) => setV({ ...v, price: e.target.value === "" ? null : Number(e.target.value) })} className={cn(cell, "w-28")} />
      </td>
      <td className="py-2 pr-2">
        <input aria-label="Stock" type="number" min={0} value={v.stock} onChange={(e) => setV({ ...v, stock: Math.max(0, Number(e.target.value) || 0) })} className={cn(cell, "w-20 tabular-nums", v.stock <= 3 && "border-amber-400")} />
      </td>
      <td className="py-2 pr-2"><input aria-label="On sale" type="checkbox" checked={v.is_active} onChange={(e) => setV({ ...v, is_active: e.target.checked })} className="size-4 accent-[var(--hv-green)]" /></td>
      <td className="py-2">
        <div className="flex justify-end gap-1">
          <Button size="sm" disabled={!dirty || pending} onClick={save} className="rounded-full">{pending ? "…" : "Save"}</Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Delete ${v.sku}`}
            disabled={pending}
            onClick={() => {
              if (!window.confirm(`Delete variant ${v.sku}?`)) return;
              start(async () => {
                const r = await deleteVariant(v.id);
                if (!r.ok) toast.error(r.error);
              });
            }}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </td>
    </tr>
  );
}

function ColourwayForm({ productId, skuPrefix }: { productId: string; skuPrefix: string }) {
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [hex, setHex] = useState("#0c6050");
  const [sizes, setSizes] = useState("S, M, L, XL");
  const [stock, setStock] = useState(10);
  const [prefix, setPrefix] = useState(skuPrefix);

  return (
    <form
      className="rounded-2xl border border-dashed bg-muted/40 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await addColourway(productId, {
            color_name: name,
            color_hex: hex,
            sizes: sizes.split(",").map((s) => s.trim()).filter(Boolean),
            stock,
            sku_prefix: prefix,
          });
          if (!r.ok) return void toast.error(r.fieldErrors ? Object.values(r.fieldErrors)[0]?.[0] ?? r.error : r.error);
          toast.success(`${name}: ${r.data.created} variants added`);
          setName("");
        });
      }}
    >
      <p className="mb-3 text-sm font-semibold">Add a colourway</p>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[auto_1fr_1fr_90px_140px_auto]">
        <div className="space-y-1.5">
          <Label htmlFor="cw-hex">Colour</Label>
          <input id="cw-hex" type="color" value={hex} onChange={(e) => setHex(e.target.value)} className="block h-10 w-14 cursor-pointer rounded-lg border bg-white p-1" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cw-name">Colour name</Label>
          <Input id="cw-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Forest Green" className="bg-white" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cw-sizes">Sizes (comma separated)</Label>
          <Input id="cw-sizes" value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="S, M, L, XL or One size" className="bg-white" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cw-stock">Stock each</Label>
          <Input id="cw-stock" type="number" min={0} value={stock} onChange={(e) => setStock(Math.max(0, Number(e.target.value) || 0))} className="bg-white" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cw-prefix">SKU prefix</Label>
          <Input id="cw-prefix" value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} className="bg-white font-mono text-xs" />
        </div>
        <Button type="submit" disabled={pending || !name} className="h-10 rounded-full px-5">{pending ? "Adding…" : "Add"}</Button>
      </div>
    </form>
  );
}
