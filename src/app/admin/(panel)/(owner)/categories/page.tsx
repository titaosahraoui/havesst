import type { Metadata } from "next";
import { CategoriesManager } from "@/components/admin/categories/categories-manager";
import { PageHeader } from "@/components/admin/page-header";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Categories" };

export default async function AdminCategoriesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("categories")
    .select("id, name, slug, description, sort_order, products(count)")
    .order("sort_order");

  type Row = NonNullable<typeof data>[number] & { products: { count: number }[] };
  const categories = ((data ?? []) as Row[]).map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description ?? "",
    sort_order: c.sort_order,
    products: c.products[0]?.count ?? 0,
  }));

  return (
    <>
      <PageHeader title="Categories" description="Shown in the shop menu at /categories/<url>. Lower order numbers come first." />
      <CategoriesManager categories={categories} />
    </>
  );
}
