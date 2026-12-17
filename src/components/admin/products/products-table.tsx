"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDownUp, Search } from "lucide-react";
import { StatusPill } from "@/components/admin/status-badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { productStatusMeta } from "@/lib/admin/labels";
import { formatMoney } from "@/lib/money";
import type { ProductStatus } from "@/types/database";

export type ProductRow = {
  id: string;
  name: string;
  slug: string;
  status: ProductStatus;
  category: string | null;
  priceCents: number;
  variants: number;
  stock: number;
  lowStock: number;
  cover: string | null;
  updatedAt: string;
};

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
});

const col = createColumnHelper<typeof features, ProductRow>();

const columns = col.columns([
  col.accessor("name", {
    header: "Product",
    cell: ({ row }) => (
      <Link href={`/admin/products/${row.original.id}`} className="flex items-center gap-3 font-medium after:absolute after:inset-0">
        <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-hv-studio">
          {row.original.cover ? <Image src={row.original.cover} alt="" width={88} height={88} className="size-full object-cover" /> : null}
        </span>
        <span>
          {row.original.name}
          <span className="block font-mono text-xs font-normal text-muted-foreground">/{row.original.slug}</span>
        </span>
      </Link>
    ),
  }),
  col.accessor("category", { header: "Category", cell: (c) => c.getValue() ?? <span className="text-muted-foreground">-</span> }),
  col.accessor("status", { header: "Status", cell: (c) => <StatusPill {...productStatusMeta[c.getValue()]} /> }),
  col.accessor("priceCents", { header: "Price", sortFn: "basic", cell: (c) => <span className="tabular-nums">{formatMoney(c.getValue())}</span> }),
  col.accessor("variants", { header: "Variants", sortFn: "basic" }),
  col.accessor("stock", {
    header: "Stock",
    sortFn: "basic",
    cell: ({ row }) => (
      <span className="tabular-nums">
        {row.original.stock}
        {row.original.lowStock ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{row.original.lowStock} low</span> : null}
      </span>
    ),
  }),
]);

export function ProductsTable({ data }: { data: ProductRow[] }) {
  const [globalFilter, setGlobalFilter] = useState("");
  const table = useTable({
    features,
    columns,
    data,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: "includesString",
  });

  return (
    <>
      <div className="relative mb-4 w-full sm:w-72">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} placeholder="Search products" className="h-10 bg-white pl-9" />
      </div>
      <div className="overflow-hidden rounded-2xl border bg-white">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder ? null : (
                      <button type="button" onClick={header.column.getToggleSortingHandler()} className="inline-flex items-center gap-1.5">
                        <table.FlexRender header={header} />
                        <ArrowDownUp className="size-3 opacity-40" />
                      </button>
                    )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="relative">
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id}><table.FlexRender cell={cell} /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow><TableCell colSpan={columns.length} className="py-10 text-center text-muted-foreground">No products found.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
