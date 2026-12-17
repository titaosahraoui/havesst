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
  UserCog,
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
import type { AppRole } from "@/types/database";

const sections = [
  {
    label: "Overview",
    items: [{ href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: Package, ownerOnly: true },
      { href: "/admin/categories", label: "Categories", icon: Tags, ownerOnly: true },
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
    items: [
      { href: "/admin/settings", label: "Settings", icon: Settings, ownerOnly: true },
      { href: "/admin/team", label: "Team", icon: UserCog, ownerOnly: true },
    ],
  },
];

// The menu is static; only the active highlight depends on the URL, so it streams
// in under <Suspense> (required for dynamic routes with Cache Components).
// role: links staff can't use are hidden (the pages and database refuse them anyway).
export function AdminSidebar({ role = "staff" }: { role?: AppRole }) {
  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-6 text-hv-green">
        <Link href="/admin/dashboard" className="text-lg">
          <Wordmark />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <Suspense fallback={<SidebarNav pathname="" role={role} />}>
          <ActiveSidebarNav role={role} />
        </Suspense>
      </SidebarContent>
    </Sidebar>
  );
}

function ActiveSidebarNav({ role }: { role: AppRole }) {
  return <SidebarNav pathname={usePathname()} role={role} />;
}

function SidebarNav({ pathname, role }: { pathname: string; role: AppRole }) {
  const visible = sections
    .map((section) => ({ ...section, items: section.items.filter((item) => role === "admin" || !("ownerOnly" in item && item.ownerOnly)) }))
    .filter((section) => section.items.length);
  return visible.map((section) => (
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
