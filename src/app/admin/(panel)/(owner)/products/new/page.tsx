import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { ProductForm } from "@/components/admin/products/product-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  const supabase = await createClient();
  const { data: categories } = await supabase.from("categories").select("id, name").order("sort_order");

  return (
    <div className="space-y-6">
      <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Products
      </Link>
      <PageHeader title="New product" description="Start with the basics. Sizes, colours and photos come next." />
      <ProductForm
        categories={categories ?? []}
        initial={{
          id: null,
          name: "",
          slug: "",
          category_id: null,
          collection: "",
          description: "",
          details_text: "",
          size_guide: "",
          price: 0,
          compare_at_price: null,
          status: "draft",
          is_featured: false,
        }}
      />
    </div>
  );
}
