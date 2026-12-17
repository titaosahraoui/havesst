import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { requireOwner } from "@/lib/auth";

// Products, categories, settings and team: store admin only (role "admin").
// Staff who open these URLs are sent to the dashboard.
export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <OwnerGate>{children}</OwnerGate>
    </Suspense>
  );
}

async function OwnerGate({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return <>{children}</>;
}
