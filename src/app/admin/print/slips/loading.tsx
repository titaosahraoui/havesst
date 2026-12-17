import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-[210mm] space-y-4 p-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-[130mm] w-full" />
    </div>
  );
}
