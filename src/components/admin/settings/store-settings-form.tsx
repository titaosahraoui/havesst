"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { saveSettings, type SettingsValues } from "@/actions/admin/settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function StoreSettingsForm({ initial, currency }: { initial: SettingsValues; currency: string }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const field = (k: keyof SettingsValues) => ({
    value: v[k] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }),
  });

  return (
    <Card className="rounded-2xl">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Store</CardTitle>
        <Button
          disabled={!dirty || pending}
          className="rounded-full px-5"
          onClick={() =>
            start(async () => {
              const r = await saveSettings(v);
              if (r.ok) {
                setSaved(v);
                toast.success("Settings saved");
              } else toast.error(r.error);
            })
          }
        >
          {pending ? "Saving…" : "Save"}
        </Button>
      </CardHeader>
      <CardContent className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="store_name">Store name</Label>
          <Input id="store_name" {...field("store_name")} />
        </div>
        <div className="space-y-2">
          <Label>Currency</Label>
          <Input value={`${currency} (Algerian dinar)`} disabled />
        </div>
        <div className="space-y-2">
          <Label htmlFor="notification_email">New-order emails go to</Label>
          <Input id="notification_email" type="email" placeholder="Uses ORDER_NOTIFICATION_EMAIL if empty" {...field("notification_email")} />
          <p className="text-xs text-muted-foreground">Until you verify a domain in Resend, this must be your Resend account&apos;s email.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact_phone">Customer service phone</Label>
          <Input id="contact_phone" type="tel" placeholder="0550 12 34 56" {...field("contact_phone")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="whatsapp_phone">WhatsApp number</Label>
          <Input id="whatsapp_phone" type="tel" placeholder="0550 12 34 56" {...field("whatsapp_phone")} />
          <p className="text-xs text-muted-foreground">Shows a WhatsApp button on product, order and tracking pages. Leave empty to hide it.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact_email">Customer service email</Label>
          <Input id="contact_email" type="email" {...field("contact_email")} />
        </div>
      </CardContent>
    </Card>
  );
}
