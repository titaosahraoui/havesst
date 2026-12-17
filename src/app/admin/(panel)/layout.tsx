import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s | HOVEST Admin" },
  robots: { index: false },
};

// The shell renders instantly; the admin check streams in (Cache Components).
export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <SidebarProvider>
      {/* Staff links first; admin-only links stream in once the role is known. */}
      <Suspense fallback={<AdminSidebar />}>
        <RoleSidebar />
      </Suspense>
      <SidebarInset className="bg-[#f7f7f5]">
        <header className="flex h-14 items-center gap-3 border-b bg-white px-4">
          <SidebarTrigger />
        </header>
        <div className="p-6 md:p-8">
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-2xl" />}>
            <AdminGate>{children}</AdminGate>
          </Suspense>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function RoleSidebar() {
  const { profile } = await requireAdmin();
  return <AdminSidebar role={profile.role} />;
}

async function AdminGate({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}
