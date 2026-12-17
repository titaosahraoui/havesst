"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import {
  Boxes,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Tags,
  Users,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Wordmark } from "@/components/storefront/wordmark";

const sections = [
  {
    label: "Overview",
    items: [{ href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/categories", label: "Categories", icon: Tags },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
      { href: "/admin/customers", label: "Customers", icon: Users },
    ],
  },
  {
    label: "Store",
    items: [{ href: "/admin/settings", label: "Settings", icon: Settings }],
  },
];

// The menu is static; only the active highlight depends on the URL, so it streams
// in under <Suspense> (required for dynamic routes with Cache Components).
export function AdminSidebar() {
  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-6 text-hv-green">
        <Link href="/admin/dashboard" className="text-lg">
          <Wordmark />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <Suspense fallback={<SidebarNav pathname="" />}>
          <ActiveSidebarNav />
        </Suspense>
      </SidebarContent>
    </Sidebar>
  );
}

function ActiveSidebarNav() {
  return <SidebarNav pathname={usePathname()} />;
}

function SidebarNav({ pathname }: { pathname: string }) {
  return sections.map((section) => (
    <SidebarGroup key={section.label}>
      <SidebarGroupLabel className="type-eyebrow text-[0.6rem]">{section.label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {section.items.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton isActive={pathname.startsWith(item.href)} render={<Link href={item.href} />}>
                <item.icon />
                <span>{item.label}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  ));
}
