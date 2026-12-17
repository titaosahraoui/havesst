"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from "lucide-react";
import { addProductImages, deleteProductImage, reorderProductImages, updateProductImage } from "@/actions/admin/products";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { compressImage } from "@/lib/admin/compress-image";
import { createClient } from "@/lib/supabase/client";

export type ImageRow = { id: string; url: string; alt: string; color_name: string | null };

export function ImagesManager({ productId, productName, images, colours }: { productId: string; productName: string; images: ImageRow[]; colours: string[] }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function upload(files: FileList) {
    const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, 20);
    if (!list.length) return;
    const supabase = createClient();
    const uploaded: { storage_path: string; alt: string; color_name: string | null }[] = [];
    try {
      for (const [i, file] of list.entries()) {
        setUploading(`Uploading ${i + 1} of ${list.length}…`);
        const blob = await compressImage(file);
        const path = `${productId}/${crypto.randomUUID()}.webp`;
        const { error } = await supabase.storage.from("product-images").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
        if (error) throw error;
        uploaded.push({ storage_path: path, alt: productName, color_name: null });
      }
      const r = await addProductImages(productId, uploaded);
      if (r.ok) toast.success(`${uploaded.length} photo${uploaded.length > 1 ? "s" : ""} added`);
      else toast.error(r.error);
    } catch {
      toast.error("Upload failed. Check your connection and that you're signed in as admin.");
      if (uploaded.length) await addProductImages(productId, uploaded);
    } finally {
      setUploading(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function move(index: number, dir: -1 | 1) {
    const ids = images.map((i) => i.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    start(async () => {
      const r = await reorderProductImages(productId, ids);
      if (!r.ok) toast.error(r.error);
    });
  }

  return (
    <Card className="rounded-2xl">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Photos</CardTitle>
          <CardDescription>The first photo is the cover. Tag a photo with a colour to show it when that colour is picked.</CardDescription>
        </div>
        <Button onClick={() => inputRef.current?.click()} disabled={!!uploading} className="shrink-0 rounded-full">
          <ImagePlus /> {uploading ?? "Upload"}
        </Button>
        <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && upload(e.target.files)} />
      </CardHeader>
      <CardContent>
        {images.length ? (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {images.map((img, i) => (
              <li key={img.id} className="overflow-hidden rounded-xl border bg-white">
                <div className="relative bg-hv-studio">
                  <Image src={img.url} alt={img.alt} width={400} height={533} className="aspect-[3/4] w-full object-cover" />
                  {i === 0 ? <span className="absolute top-2 left-2 rounded-full bg-hv-green px-2 py-0.5 text-xs font-semibold text-white">Cover</span> : null}
                </div>
                <div className="space-y-2 p-2.5">
                  <select
                    aria-label="Colour"
                    defaultValue={img.color_name ?? ""}
                    disabled={pending}
                    onChange={(e) =>
                      start(async () => {
                        const r = await updateProductImage(img.id, { alt: img.alt, color_name: e.target.value || null });
                        if (!r.ok) toast.error(r.error);
                      })
                    }
                    className="h-8 w-full rounded-md border bg-white px-2 text-xs"
                  >
                    <option value="">All colours</option>
                    {colours.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input
                    aria-label="Image description"
                    defaultValue={img.alt}
                    placeholder="Describe the photo"
                    onBlur={(e) => {
                      if (e.target.value === img.alt) return;
                      start(async () => {
                        const r = await updateProductImage(img.id, { alt: e.target.value, color_name: img.color_name });
                        if (!r.ok) toast.error(r.error);
                      });
                    }}
                    className="h-8 w-full rounded-md border bg-white px-2 text-xs"
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex gap-1">
                      <Button size="icon-sm" variant="ghost" aria-label="Move left" disabled={pending || i === 0} onClick={() => move(i, -1)}><ArrowLeft /></Button>
                      <Button size="icon-sm" variant="ghost" aria-label="Move right" disabled={pending || i === images.length - 1} onClick={() => move(i, 1)}><ArrowRight /></Button>
                    </div>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Delete photo"
                      disabled={pending}
                      onClick={() => {
                        if (!window.confirm("Delete this photo?")) return;
                        start(async () => {
                          const r = await deleteProductImage(img.id);
                          if (!r.ok) toast.error(r.error);
                        });
                      }}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <button type="button" onClick={() => inputRef.current?.click()} className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-14 text-sm text-muted-foreground hover:bg-muted/40">
            <ImagePlus className="size-6" /> Add photos (they&apos;re compressed automatically)
          </button>
        )}
      </CardContent>
    </Card>
  );
}
