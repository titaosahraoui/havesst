import { cn } from "@/lib/utils";

export function StatusPill({ label, className }: { label: string; className: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", className)}>
      {label}
    </span>
  );
}
