"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { deleteProduct, saveProduct } from "@/actions/admin/products";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { slugify } from "@/lib/slug";
import { productFormSchema } from "@/lib/validations/product";

const formSchema = productFormSchema.omit({ details: true }).extend({ details_text: z.string().max(2000) });
type FormValues = z.infer<typeof formSchema>;

export type ProductFormInitial = FormValues & { id: string | null };

const selectClass = "h-10 w-full rounded-lg border border-input bg-white px-3 text-sm";

export function ProductForm({ initial, categories }: { initial: ProductFormInitial; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isNew = !initial.id;

  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: initial });
  const { register, setValue, getValues, setError, formState: { errors, isDirty, dirtyFields } } = form;

  const onSubmit = form.handleSubmit((values) => {
    const { details_text, ...rest } = values;
    const details = details_text.split("\n").map((l) => l.trim()).filter(Boolean);
    start(async () => {
      const r = await saveProduct(initial.id, { ...rest, details });
      if (!r.ok) {
        for (const [f, m] of Object.entries(r.fieldErrors ?? {})) setError(f as keyof FormValues, { message: m[0] });
        toast.error(r.error);
        return;
      }
      toast.success(isNew ? "Product created. Now add sizes and photos." : "Product saved");
      if (isNew) router.replace(`/admin/products/${r.data.id}`);
      else form.reset(values);
    });
  });

  const err = (k: keyof FormValues) => (errors[k] ? <p className="text-sm text-destructive">{errors[k]?.message}</p> : null);

  return (
    <form onSubmit={onSubmit} noValidate>
      <Card className="rounded-2xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Details</CardTitle>
          <div className="flex gap-2">
            {!isNew ? (
              <Button type="button" variant="ghost" className="rounded-full text-destructive" onClick={() => setConfirmDelete(true)}>Delete</Button>
            ) : null}
            <Button type="submit" disabled={pending || (!isNew && !isDirty)} className="rounded-full px-5">
              {pending ? "Saving…" : isNew ? "Create product" : "Save changes"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              aria-invalid={!!errors.name}
              {...register("name", {
                onChange: (e) => {
                  if (isNew && !dirtyFields.slug) setValue("slug", slugify(e.target.value));
                },
              })}
            />
            {err("name")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="slug">URL</Label>
            <div className="flex items-center rounded-lg border border-input bg-white pl-3 text-sm text-muted-foreground">
              /products/
              <input id="slug" className="h-10 flex-1 bg-transparent pr-3 text-foreground outline-none" aria-invalid={!!errors.slug} {...register("slug")} />
            </div>
            {err("slug")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="category_id">Category</Label>
            <select id="category_id" className={selectClass} {...register("category_id", { setValueAs: (v) => (v ? v : null) })}>
              <option value="">No category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="price">Price (DA)</Label>
            <Input id="price" type="number" inputMode="numeric" min={0} step={50} aria-invalid={!!errors.price} {...register("price", { valueAsNumber: true })} />
            {err("price")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="compare_at_price">Compare-at price (DA) <span className="text-muted-foreground">(optional, shows as crossed out)</span></Label>
            <Input id="compare_at_price" type="number" inputMode="numeric" min={0} step={50} {...register("compare_at_price", { setValueAs: (v) => (v === "" || v == null ? null : Number(v)) })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="collection">Collection</Label>
            <Input id="collection" placeholder="FW26/27" {...register("collection")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <select id="status" className={selectClass} {...register("status")}>
              <option value="draft">Draft (hidden)</option>
              <option value="active">Active (on the shop)</option>
              <option value="archived">Archived (hidden)</option>
            </select>
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" rows={4} {...register("description")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="details_text">Details <span className="text-muted-foreground">(one per line)</span></Label>
            <Textarea id="details_text" rows={4} placeholder={"100% Premium Cotton\n340 GSM"} {...register("details_text")} />
          </div>
          <label className="flex items-center gap-3 self-start rounded-xl border bg-white p-4 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--hv-green)]" {...register("is_featured")} />
            <span><span className="font-medium">Featured</span><span className="block text-muted-foreground">Shown first in the shop</span></span>
          </label>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="size_guide">Verified size guide <span className="text-muted-foreground">(optional)</span></Label>
            <p id="size-guide-help" className="text-sm text-muted-foreground">Enter only confirmed measurements for this product. Include units and how the measurements were taken. Leave blank until verified.</p>
            <Textarea id="size_guide" rows={5} aria-describedby="size-guide-help" aria-invalid={!!errors.size_guide} {...register("size_guide")} />
            {err("size_guide")}
          </div>
        </CardContent>
      </Card>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {getValues("name")}?</DialogTitle>
            <DialogDescription>
              Its sizes, stock and photos are deleted too. Past orders keep their details. To hide it instead, set the status to Archived.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Keep it</DialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await deleteProduct(initial.id!);
                  if (!r.ok) return void toast.error(r.error);
                  toast.success("Product deleted");
                  router.replace("/admin/products");
                })
              }
            >
              Delete product
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
