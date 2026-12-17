import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { InventoryTable, type InventoryRow } from "@/components/admin/inventory/inventory-table";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Inventory" };

export default async function AdminInventoryPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_variants")
    .select("id, sku, color_name, color_hex, size, stock, is_active, sort_order, products!inner(id, name, status)")
    .order("product_id")
    .order("sort_order");

  type Row = NonNullable<typeof data>[number] & { products: { id: string; name: string; status: string } };
  const rows: InventoryRow[] = ((data ?? []) as Row[]).map((v) => ({
    id: v.id,
    sku: v.sku,
    productId: v.products.id,
    product: v.products.name,
    productStatus: v.products.status,
    color: v.color_name,
    hex: v.color_hex,
    size: v.size,
    stock: v.stock,
    active: v.is_active,
  }));

  return (
    <>
      <PageHeader title="Inventory" description="Stock for every colour and size. Type a number and press Enter to save." />
      {error ? <p className="text-destructive">Couldn&apos;t load inventory.</p> : <InventoryTable rows={rows} />}
    </>
  );
}
