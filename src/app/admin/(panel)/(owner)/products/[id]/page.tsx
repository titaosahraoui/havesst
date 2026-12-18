import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { ImagesManager } from "@/components/admin/products/images-manager";
import { ProductForm } from "@/components/admin/products/product-form";
import { VariantsManager } from "@/components/admin/products/variants-manager";
import { StatusPill } from "@/components/admin/status-badge";
import { productStatusMeta } from "@/lib/admin/labels";
import { productImageUrl } from "@/lib/images";
import { skuPart } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";
import type { ProductImage, ProductVariant } from "@/types/database";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: product }, { data: categories }] = await Promise.all([
    supabase.from("products").select("*, product_variants(*), product_images(*)").eq("id", id).maybeSingle(),
    supabase.from("categories").select("id, name").order("sort_order"),
  ]);
  if (!product) notFound();

  const p = product as typeof product & { product_variants: ProductVariant[]; product_images: ProductImage[] };
  const variants = [...p.product_variants].sort((a, b) => a.sort_order - b.sort_order);
  const images = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order);
  const colours = [...new Set(variants.map((v) => v.color_name).filter((c): c is string => !!c))];

  return (
    <div className="space-y-6">
      <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Products
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="type-headline text-4xl">{p.name}</h1>
          <StatusPill {...productStatusMeta[p.status]} />
        </div>
        {p.status === "active" ? (
          <Link href={`/products/${p.slug}`} target="_blank" className="inline-flex items-center gap-1.5 text-sm text-hv-green hover:underline">
            View in shop <ExternalLink className="size-3.5" />
          </Link>
        ) : null}
      </div>

      <ProductForm
        key={p.updated_at}
        categories={categories ?? []}
        initial={{
          id: p.id,
          name: p.name,
          slug: p.slug,
          category_id: p.category_id,
          collection: p.collection ?? "",
          description: p.description ?? "",
          details_text: p.details.join("\n"),
          size_guide: p.size_guide ?? "",
          price: p.price_cents / 100,
          compare_at_price: p.compare_at_price_cents == null ? null : p.compare_at_price_cents / 100,
          status: p.status,
          is_featured: p.is_featured,
        }}
      />

      <VariantsManager
        productId={p.id}
        skuPrefix={`HV-${skuPart(p.slug.split("-").map((w) => w[0]).join("")) || "P"}`}
        variants={variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          color_name: v.color_name,
          color_hex: v.color_hex,
          size: v.size,
          price: v.price_cents == null ? null : v.price_cents / 100,
          stock: v.stock,
          is_active: v.is_active,
        }))}
      />

      <ImagesManager
        productId={p.id}
        productName={p.name}
        colours={colours}
        images={images.map((img) => ({ id: img.id, url: productImageUrl(img.storage_path), alt: img.alt, color_name: img.color_name }))}
      />
    </div>
  );
}
