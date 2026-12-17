import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { TeamManager } from "@/components/admin/team/team-manager";
import { requireOwner } from "@/lib/auth";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const { supabase, profile } = await requireOwner();
  const { data: members } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, created_at")
    .order("created_at", { ascending: true });

  return (
    <>
      <PageHeader title="Team" description="Who can sign in to this admin, and what they can do." />
      <TeamManager members={members ?? []} currentUserId={profile.id} />
    </>
  );
}
