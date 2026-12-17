"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { deleteCategory, saveCategory } from "@/actions/admin/categories";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { slugify } from "@/lib/slug";

type Category = { id: string; name: string; slug: string; description: string; sort_order: number; products: number };

export function CategoriesManager({ categories }: { categories: Category[] }) {
  return (
    <div className="space-y-4">
      <Card className="rounded-2xl">
        <CardContent className="divide-y p-0">
          <div className="grid grid-cols-[1fr_1fr_80px_90px_auto] gap-3 px-5 py-3 text-xs font-medium text-muted-foreground">
            <span>Name</span><span>URL</span><span>Order</span><span>Products</span><span />
          </div>
          {categories.map((c) => <CategoryRow key={`${c.id}-${c.name}-${c.slug}-${c.sort_order}`} category={c} />)}
          {!categories.length ? <p className="px-5 py-8 text-center text-sm text-muted-foreground">No categories yet.</p> : null}
        </CardContent>
      </Card>
      <NewCategory nextOrder={(categories.at(-1)?.sort_order ?? 0) + 1} />
    </div>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const [name, setName] = useState(category.name);
  const [slug, setSlug] = useState(category.slug);
  const [order, setOrder] = useState(category.sort_order);
  const [pending, start] = useTransition();
  const dirty = name !== category.name || slug !== category.slug || order !== category.sort_order;

  return (
    <div className="grid grid-cols-[1fr_1fr_80px_90px_auto] items-center gap-3 px-5 py-3">
      <Input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <Input aria-label="URL" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} className="font-mono text-xs" />
      <Input aria-label="Order" type="number" min={0} value={order} onChange={(e) => setOrder(Number(e.target.value) || 0)} />
      <span className="text-sm tabular-nums text-muted-foreground">{category.products}</span>
      <div className="flex gap-1">
        <Button
          size="sm"
          disabled={!dirty || pending}
          className="rounded-full"
          onClick={() =>
            start(async () => {
              const r = await saveCategory(category.id, { name, slug, description: category.description, sort_order: order });
              if (r.ok) toast.success("Category saved");
              else toast.error(r.error);
            })
          }
        >
          Save
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`Delete ${category.name}`}
          disabled={pending}
          onClick={() => {
            const note = category.products ? ` Its ${category.products} products stay, with no category.` : "";
            if (!window.confirm(`Delete "${category.name}"?${note}`)) return;
            start(async () => {
              const r = await deleteCategory(category.id);
              if (!r.ok) toast.error(r.error);
            });
          }}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function NewCategory({ nextOrder }: { nextOrder: number }) {
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-wrap gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveCategory(null, { name, slug: slugify(name), description: "", sort_order: nextOrder });
          if (r.ok) {
            toast.success(`${name} added`);
            setName("");
          } else toast.error(r.error);
        });
      }}
    >
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category, e.g. Jackets" className="h-10 max-w-xs bg-white" />
      <Button type="submit" disabled={pending || name.trim().length < 2} className="h-10 rounded-full px-5">Add category</Button>
    </form>
  );
}
