"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDay } from "@/lib/admin/labels";
import { formatMoney } from "@/lib/money";

// Single series: one validated green (#0f8a6a passes chroma, lightness and contrast on white).
const BAR = "#0f8a6a";

type Point = { day: string; revenue_cents: number; orders: number };

const compactDa = new Intl.NumberFormat("fr-DZ", { notation: "compact", maximumFractionDigits: 1 });

export function RevenueChart({ data }: { data: Point[] }) {
  const rows = data.map((d) => ({ ...d, revenue: d.revenue_cents / 100 }));
  return (
    <div>
      <div className="h-64" role="img" aria-label="Daily revenue for the last 30 days">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="#ebe9e2" strokeWidth={1} />
            <XAxis
              dataKey="day"
              tickFormatter={(d: string) => formatDay(d)}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={24}
              tick={{ fontSize: 12, fill: "#5d6461" }}
            />
            <YAxis
              tickFormatter={(v: number) => compactDa.format(v)}
              tickLine={false}
              axisLine={false}
              width={44}
              tick={{ fontSize: 12, fill: "#5d6461" }}
            />
            <Tooltip
              cursor={{ fill: "rgba(12, 96, 80, 0.06)" }}
              content={({ active, payload }) => {
                const p = active && payload?.[0]?.payload as (Point & { revenue: number }) | undefined;
                if (!p) return null;
                return (
                  <div className="rounded-lg border bg-white px-3 py-2 text-sm shadow-sm">
                    <p className="font-medium">{formatDay(p.day)}</p>
                    <p className="tabular-nums">{formatMoney(p.revenue_cents)}</p>
                    <p className="text-muted-foreground">{p.orders} order{p.orders === 1 ? "" : "s"}</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="revenue" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted-foreground">View as table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-muted-foreground"><tr><th className="py-1 font-medium">Day</th><th className="font-medium">Revenue</th><th className="font-medium">Orders</th></tr></thead>
          <tbody>
            {rows.filter((r) => r.orders > 0).map((r) => (
              <tr key={r.day} className="border-t"><td className="py-1">{formatDay(r.day)}</td><td>{formatMoney(r.revenue_cents)}</td><td>{r.orders}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
