import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({ page, pageSize, total, hrefFor }: { page: number; pageSize: number; total: number; hrefFor: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const link = "inline-flex size-9 items-center justify-center rounded-full border bg-white";
  return (
    <div className="mt-6 flex items-center justify-end gap-3 text-sm text-muted-foreground">
      <span>Page {page} of {pages}</span>
      <Link aria-label="Previous page" href={hrefFor(page - 1)} className={cn(link, page <= 1 && "pointer-events-none opacity-40")}><ChevronLeft className="size-4" /></Link>
      <Link aria-label="Next page" href={hrefFor(page + 1)} className={cn(link, page >= pages && "pointer-events-none opacity-40")}><ChevronRight className="size-4" /></Link>
    </div>
  );
}
