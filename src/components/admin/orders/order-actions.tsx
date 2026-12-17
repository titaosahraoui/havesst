"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { resendOrderNotification, saveAdminNote, updateOrderStatus } from "@/actions/admin/orders";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ORDER_STATUSES, nextOrderStatus, orderStatusMeta } from "@/lib/admin/labels";
import type { OrderStatus } from "@/types/database";

const nextLabel: Partial<Record<OrderStatus, string>> = {
  confirmed: "Mark confirmed",
  processing: "Start preparing",
  shipped: "Mark shipped",
  delivered: "Mark delivered (paid)",
};

export function OrderActions({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [pending, start] = useTransition();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const next = nextOrderStatus[status];

  function setStatus(s: OrderStatus) {
    start(async () => {
      const r = await updateOrderStatus(orderId, s);
      if (r.ok) toast.success(`Order ${orderStatusMeta[s].label.toLowerCase()}`);
      else toast.error(r.error);
    });
  }

  if (status === "cancelled") return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Set status"
        disabled={pending}
        value={status}
        onChange={(e) => {
          const s = e.target.value as OrderStatus;
          if (s === "cancelled") setConfirmCancel(true);
          else setStatus(s);
        }}
        className="h-10 rounded-full border bg-white px-4 text-sm"
      >
        {ORDER_STATUSES.map((s) => (
          <option key={s} value={s}>{orderStatusMeta[s].label}</option>
        ))}
      </select>
      {next ? (
        <Button disabled={pending} onClick={() => setStatus(next)} className="h-10 rounded-full px-5">
          {pending ? "Saving…" : nextLabel[next]}
        </Button>
      ) : null}
      <Button variant="destructive" disabled={pending} onClick={() => setConfirmCancel(true)} className="h-10 rounded-full px-5">
        Cancel order
      </Button>

      <Dialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this order?</DialogTitle>
            <DialogDescription>
              The items go back into stock. A cancelled order can&apos;t be reopened.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Keep order</DialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => {
                setConfirmCancel(false);
                setStatus("cancelled");
              }}
            >
              Cancel order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function OrderNoteForm({ orderId, initialNote }: { orderId: string; initialNote: string }) {
  const [note, setNote] = useState(initialNote);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveAdminNote(orderId, note);
          if (r.ok) toast.success("Note saved");
          else toast.error(r.error);
        });
      }}
    >
      <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Called at 14:00, confirmed. Yalidine tracking: …" />
      <Button type="submit" variant="outline" disabled={pending || note === initialNote} className="rounded-full">
        {pending ? "Saving…" : "Save note"}
      </Button>
    </form>
  );
}

export function ResendEmailButton({ orderId }: { orderId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      className="rounded-full"
      onClick={() =>
        start(async () => {
          const r = await resendOrderNotification(orderId);
          if (r.ok) toast.success("Email sent");
          else toast.error(r.error);
        })
      }
    >
      {pending ? "Sending…" : "Resend email"}
    </Button>
  );
}
