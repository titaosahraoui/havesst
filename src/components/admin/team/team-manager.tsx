"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { addTeamMember, removeTeamMember, setTeamRole } from "@/actions/admin/team";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AppRole } from "@/types/database";

type Member = { id: string; email: string; full_name: string | null; role: AppRole; created_at: string };

const ROLE_HELP: Record<AppRole, string> = {
  admin: "Everything, including products, prices, settings and the team.",
  staff: "Orders, calls, customers and stock. No prices, products, settings or team.",
};

const selectClass = "h-9 rounded-md border bg-white px-2 text-sm disabled:opacity-60";

export function TeamManager({ members, currentUserId }: { members: Member[]; currentUserId: string }) {
  return (
    <div className="space-y-6">
      <Card className="rounded-2xl">
        <CardContent className="divide-y p-0">
          <div className="hidden grid-cols-[1fr_140px_auto] gap-3 px-5 py-3 text-xs font-medium text-muted-foreground sm:grid">
            <span>Person</span><span>Role</span><span />
          </div>
          {members.map((m) => <MemberRow key={`${m.id}-${m.role}`} member={m} isSelf={m.id === currentUserId} />)}
        </CardContent>
      </Card>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        {(Object.keys(ROLE_HELP) as AppRole[]).map((r) => (
          <div key={r} className="rounded-xl bg-white p-4">
            <dt className="font-medium capitalize">{r}</dt>
            <dd className="text-muted-foreground">{ROLE_HELP[r]}</dd>
          </div>
        ))}
      </dl>
      <AddMember />
    </div>
  );
}

function MemberRow({ member, isSelf }: { member: Member; isSelf: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="grid items-center gap-3 px-5 py-3 sm:grid-cols-[1fr_140px_auto]">
      <div className="min-w-0">
        <p className="truncate font-medium">{member.full_name || member.email}{isSelf ? <span className="ml-2 text-xs text-muted-foreground">(you)</span> : null}</p>
        <p className="truncate text-sm text-muted-foreground">{member.email}</p>
      </div>
      <select
        aria-label={`Role for ${member.email}`}
        className={selectClass}
        defaultValue={member.role}
        disabled={isSelf || pending}
        onChange={(e) => {
          const role = e.target.value as AppRole;
          start(async () => {
            const r = await setTeamRole(member.id, role);
            if (r.ok) toast.success(`${member.full_name || member.email} is now ${role}`);
            else toast.error(r.error);
          });
        }}
      >
        <option value="admin">Admin</option>
        <option value="staff">Staff</option>
      </select>
      <Button
        size="sm"
        variant="ghost"
        aria-label={`Remove ${member.email}`}
        disabled={isSelf || pending}
        className="justify-self-start sm:justify-self-end"
        onClick={() => {
          if (!window.confirm(`Remove ${member.email}? They won't be able to sign in any more.`)) return;
          start(async () => {
            const r = await removeTeamMember(member.id);
            if (r.ok) toast.success("Removed");
            else toast.error(r.error);
          });
        }}
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}

function AddMember() {
  const empty = { full_name: "", email: "", role: "staff" as AppRole, password: "" };
  const [form, setForm] = useState(empty);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle>Add a team member</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await addTeamMember(form);
              if (r.ok) {
                toast.success(`${form.email} can now sign in at /admin/login`);
                setForm(empty);
              } else toast.error(r.error);
            });
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="tm-name">Name</Label>
            <Input id="tm-name" value={form.full_name} onChange={set("full_name")} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tm-email">Email</Label>
            <Input id="tm-email" type="email" value={form.email} onChange={set("email")} required autoComplete="off" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tm-role">Role</Label>
            <select id="tm-role" className={`${selectClass} w-full`} value={form.role} onChange={set("role")}>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="tm-password">First password</Label>
            <Input id="tm-password" type="password" value={form.password} onChange={set("password")} minLength={10} required autoComplete="new-password" />
            <p className="text-xs text-muted-foreground">At least 10 characters. Give it to them in person, not by email or chat.</p>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={pending} className="rounded-full px-6">{pending ? "Adding…" : "Add member"}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
