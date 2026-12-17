import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { ProductsTable, type ProductRow } from "@/components/admin/products/products-table";
import { Button } from "@/components/ui/button";
import { productImageUrl } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("id, name, slug, status, price_cents, updated_at, categories(name), product_variants(stock, is_active), product_images(storage_path, sort_order)")
    .order("updated_at", { ascending: false });

  type Row = NonNullable<typeof data>[number] & {
    categories: { name: string } | null;
    product_variants: { stock: number; is_active: boolean }[];
    product_images: { storage_path: string; sort_order: number }[];
  };

  const rows: ProductRow[] = ((data ?? []) as Row[]).map((p) => {
    const active = p.product_variants.filter((v) => v.is_active);
    const cover = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      status: p.status,
      category: p.categories?.name ?? null,
      priceCents: p.price_cents,
      variants: active.length,
      stock: active.reduce((n, v) => n + v.stock, 0),
      lowStock: active.filter((v) => v.stock <= 3).length,
      cover: cover ? productImageUrl(cover.storage_path) : null,
      updatedAt: p.updated_at,
    };
  });

  return (
    <>
      <PageHeader title="Products" description="Create, edit, publish and archive products.">
        <Button nativeButton={false} render={<Link href="/admin/products/new" />} className="h-10 rounded-full px-5">
          <Plus /> New product
        </Button>
      </PageHeader>
      {error ? <p className="text-destructive">Couldn&apos;t load products.</p> : <ProductsTable data={rows} />}
    </>
  );
}
