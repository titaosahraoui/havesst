"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  blockPhone,
  logOrderCall,
  resendOrderNotification,
  saveAdminNote,
  unblockPhone,
  updateOrderStatus,
} from "@/actions/admin/orders";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CALL_OUTCOMES,
  ORDER_STATUSES,
  callOutcomeMeta,
  isClosedStatus,
  nextOrderStatus,
  orderStatusMeta,
} from "@/lib/admin/labels";
import type { OrderStatus } from "@/types/database";

const nextLabel: Partial<Record<OrderStatus, string>> = {
  confirmed: "Mark confirmed",
  processing: "Start preparing",
  shipped: "Mark shipped",
  delivered: "Mark delivered (paid)",
};

const closeCopy = {
  cancelled: {
    title: "Cancel this order?",
    body: "The items go back into stock. A cancelled order can't be reopened.",
    keep: "Keep order",
    confirm: "Cancel order",
  },
  returned: {
    title: "Mark this order as returned?",
    body: "Use this when the customer refused the parcel or the courier sent it back. The items go back into stock and the order can't be reopened. Consider blocking the number too.",
    keep: "Not returned",
    confirm: "Mark returned",
  },
} as const;

type CloseTarget = keyof typeof closeCopy;

export function OrderActions({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [pending, start] = useTransition();
  const [closeTarget, setCloseTarget] = useState<CloseTarget | null>(null);
  const next = nextOrderStatus[status];

  function setStatus(s: OrderStatus) {
    start(async () => {
      const r = await updateOrderStatus(orderId, s);
      if (r.ok) toast.success(`Order ${orderStatusMeta[s].label.toLowerCase()}`);
      else toast.error(r.error);
    });
  }

  if (isClosedStatus(status)) return null;
  const copy = closeTarget ? closeCopy[closeTarget] : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Set status"
        disabled={pending}
        value={status}
        onChange={(e) => {
          const s = e.target.value as OrderStatus;
          if (s === "cancelled" || s === "returned") setCloseTarget(s);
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
      {status === "shipped" ? (
        <Button variant="outline" disabled={pending} onClick={() => setCloseTarget("returned")} className="h-10 rounded-full px-5">
          Returned
        </Button>
      ) : (
        <Button variant="destructive" disabled={pending} onClick={() => setCloseTarget("cancelled")} className="h-10 rounded-full px-5">
          Cancel order
        </Button>
      )}

      <Dialog open={closeTarget !== null} onOpenChange={(open) => !open && setCloseTarget(null)}>
        <DialogContent>
          {copy && closeTarget ? (
            <>
              <DialogHeader>
                <DialogTitle>{copy.title}</DialogTitle>
                <DialogDescription>{copy.body}</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>{copy.keep}</DialogClose>
                <Button
                  variant="destructive"
                  disabled={pending}
                  onClick={() => {
                    setCloseTarget(null);
                    setStatus(closeTarget);
                  }}
                >
                  {copy.confirm}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// One tap per call: the outcome is saved with an optional note.
export function CallLogger({ orderId }: { orderId: string }) {
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      <Input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        placeholder="Optional note: call back after 18:00…"
        className="h-10 bg-white"
      />
      <div className="grid grid-cols-2 gap-2">
        {CALL_OUTCOMES.map((outcome) => (
          <Button
            key={outcome}
            variant="outline"
            disabled={pending}
            className="h-10 rounded-full"
            onClick={() =>
              start(async () => {
                const r = await logOrderCall(orderId, outcome, note);
                if (r.ok) {
                  setNote("");
                  toast.success(`Call logged: ${callOutcomeMeta[outcome].label}`);
                } else toast.error(r.error);
              })
            }
          >
            {callOutcomeMeta[outcome].label}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function BlockPhoneButton({ phone, blocked, canUnblock = true }: { phone: string; blocked: boolean; canUnblock?: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();

  if (blocked) {
    if (!canUnblock) return <p className="text-xs text-muted-foreground">Only the store admin can unblock this number.</p>;
    return (
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        className="rounded-full"
        onClick={() =>
          start(async () => {
            const r = await unblockPhone(phone);
            if (r.ok) toast.success("Number unblocked");
            else toast.error(r.error);
          })
        }
      >
        {pending ? "Saving…" : "Unblock number"}
      </Button>
    );
  }

  return (
    <>
      <Button variant="outline" size="sm" className="rounded-full text-destructive" onClick={() => setOpen(true)}>
        Block this number
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Block {phone}?</DialogTitle>
            <DialogDescription>
              This number won&apos;t be able to place new orders on the website. Existing orders are not changed.
              You can unblock it from any of its orders.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            placeholder="Reason (optional): refused 2 parcels"
            className="h-10"
          />
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Keep allowed</DialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await blockPhone(phone, reason);
                  if (r.ok) {
                    setOpen(false);
                    toast.success("Number blocked");
                  } else toast.error(r.error);
                })
              }
            >
              {pending ? "Blocking…" : "Block number"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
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
