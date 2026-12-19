"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { ExternalLink, RefreshCw, Truck, X } from "lucide-react";
import { cancelShipment, listCourierDesks, refreshCourierStatus, sendToCourier } from "@/actions/admin/courier";
import { CourierAssignmentForm, type AssignmentDetails } from "./courier-assignment-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDateTime } from "@/lib/admin/labels";
import type { CourierId, OrderStatus, PickupDesk } from "@/types/database";

type CourierOption = { id: CourierId; label: string; needsDesk: boolean };
type Shipment = { courier: CourierId; courierLabel: string; tracking: string | null; status: string | null; statusAt: string | null };

const selectClass = "h-9 w-full rounded-md border bg-white px-2 text-sm disabled:opacity-60";

export function CourierCard({
  orderId,
  status,
  deliveryType,
  wilayaCode,
  communeName,
  couriers,
  requestedCourier,
  requestedDesk,
  shipment,
  assignment,
  error,
}: {
  orderId: string;
  status: OrderStatus;
  deliveryType: "home" | "desk";
  wilayaCode: number;
  communeName: string;
  couriers: CourierOption[];
  requestedCourier: CourierId | null;
  requestedDesk: PickupDesk | null;
  shipment: Shipment | null;
  assignment?: AssignmentDetails;
  error: string | null;
}) {
  if (shipment?.tracking) return <ShipmentView orderId={orderId} shipment={shipment} warning={error} />;

  if (shipment) return <p className="text-sm text-muted-foreground">This order is already being sent.</p>;
  if (assignment && (requestedCourier || assignment.assignedCourier) && ["pending", "confirmed", "processing"].includes(status)) {
    return <CourierAssignmentForm key={assignment.version} orderId={orderId} status={status} deliveryType={deliveryType} communeName={communeName} requestedCourier={requestedCourier} requestedDesk={requestedDesk} assignment={assignment} lastError={error} />;
  }

  if (!couriers.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No courier connected yet. Add Yalidine, ZR Express or NOEST API keys to the environment (see docs/COURIERS.md), then come back here.
      </p>
    );
  }
  if (status !== "confirmed" && status !== "processing") {
    return (
      <p className="text-sm text-muted-foreground">
        {status === "pending" ? "Confirm the order by phone first, then send it to a courier from here." : "Only confirmed orders can be sent to a courier."}
      </p>
    );
  }
  return <SendForm orderId={orderId} deliveryType={deliveryType} wilayaCode={wilayaCode} communeName={communeName} couriers={couriers} requestedCourier={requestedCourier} requestedDesk={requestedDesk} lastError={error} />;
}

function SendForm({
  orderId,
  deliveryType,
  wilayaCode,
  communeName,
  couriers,
  requestedCourier,
  requestedDesk,
  lastError,
}: {
  orderId: string;
  deliveryType: "home" | "desk";
  wilayaCode: number;
  communeName: string;
  couriers: CourierOption[];
  requestedCourier: CourierId | null;
  requestedDesk: PickupDesk | null;
  lastError: string | null;
}) {
  const [courier, setCourier] = useState<CourierId>(couriers.find((option) => option.id === requestedCourier)?.id ?? couriers[0].id);
  const [commune, setCommune] = useState(requestedDesk?.communeName ?? communeName);
  const [weight, setWeight] = useState("1");
  const [desks, setDesks] = useState<{ id: string; name: string; address?: string | null; commune?: string | null }[] | null>(null);
  const [deskId, setDeskId] = useState("");
  const [deskError, setDeskError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const option = couriers.find((c) => c.id === courier)!;
  const needsDesk = deliveryType === "desk" && option.needsDesk;

  useEffect(() => {
    if (!needsDesk) return;
    let cancelled = false;
    listCourierDesks(courier, wilayaCode).then((r) => {
      if (cancelled) return;
      if (r.ok) {
        setDesks(r.data.desks);
        setDeskId(requestedDesk
          ? r.data.desks.find((desk) => courier === requestedDesk.courier && desk.id === requestedDesk.id)?.id ?? ""
          : r.data.desks[0]?.id ?? "");
        setDeskError(r.data.desks.length ? null : `${option.label} has no stop-desk in this wilaya.`);
      } else setDeskError(r.error);
    });
    return () => {
      cancelled = true;
    };
  }, [courier, needsDesk, wilayaCode, option.label, requestedDesk]);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await sendToCourier(orderId, { courier, communeName: commune, weightKg: Number(weight) || 1, deskId: needsDesk ? deskId || null : null });
          if (r.ok) {
            toast.success(`Sent to ${option.label}: ${r.data.tracking}`);
            if (r.data.warning) toast.warning(r.data.warning, { duration: 10_000 });
          } else toast.error(r.error, { duration: 10_000 });
        });
      }}
    >
      {lastError ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">Last attempt failed: {lastError}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="courier">Courier</Label>
          <select
            id="courier"
            className={selectClass}
            value={courier}
            onChange={(e) => {
              setCourier(e.target.value as CourierId);
              setDesks(null);
              setDeskId("");
              setDeskError(null);
            }}
          >
            {couriers.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="courier-weight">Weight (kg)</Label>
          <Input id="courier-weight" type="number" min={0.1} max={30} step={0.1} value={weight} onChange={(e) => setWeight(e.target.value)} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="courier-commune">Commune, as the courier spells it</Label>
          <Input id="courier-commune" value={commune} onChange={(e) => setCommune(e.target.value)} />
          <p className="text-xs text-muted-foreground">If the courier refuses the commune, fix the spelling here and send again.</p>
        </div>
        {needsDesk ? (
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="courier-desk">Stop-desk</Label>
            {deskError ? (
              <p className="text-sm text-red-700">{deskError}</p>
            ) : desks === null ? (
              <p className="text-sm text-muted-foreground">Loading {option.label} desks…</p>
            ) : (
              <select id="courier-desk" className={selectClass} value={deskId} onChange={(e) => {
                setDeskId(e.target.value);
                const desk = desks.find((d) => d.id === e.target.value);
                if (desk?.commune) setCommune(desk.commune);
              }}>
                <option value="">Choose a stop-desk</option>
                {desks.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}{d.address ? ` · ${d.address}` : ""}</option>
                ))}
              </select>
            )}
          </div>
        ) : null}
      </div>
      <Button type="submit" disabled={pending || (needsDesk && !deskId)} className="rounded-full px-5">
        <Truck className="size-4" /> {pending ? "Sending…" : `Send to ${option.label}`}
      </Button>
      <p className="text-xs text-muted-foreground">The courier collects the order total, delivery included. The order moves to Preparing.</p>
    </form>
  );
}

function ShipmentView({ orderId, shipment, warning }: { orderId: string; shipment: Shipment; warning: string | null }) {
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p>
          <span className="font-medium">{shipment.courierLabel}</span>
          <span className="ml-2 font-mono">{shipment.tracking}</span>
        </p>
        {shipment.statusAt ? <p className="text-xs text-muted-foreground">{formatDateTime(shipment.statusAt)}</p> : null}
      </div>
      {shipment.status ? <p className="rounded-lg bg-muted px-3 py-2">{shipment.status}</p> : null}
      {warning ? <p className="rounded-lg bg-amber-50 p-3 text-amber-950">{warning}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          className="rounded-full"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await refreshCourierStatus(orderId);
              if (r.ok) toast.success(r.data.status ? `Status: ${r.data.status}` : "No news from the courier yet");
              else toast.error(r.error);
            })
          }
        >
          <RefreshCw className="size-3.5" /> Refresh status
        </Button>
        <Button size="sm" variant="outline" className="rounded-full" nativeButton={false} render={<a href={`/admin/courier/label/${orderId}`} target="_blank" rel="noreferrer" />}>
          <ExternalLink className="size-3.5" /> Courier label
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="rounded-full text-red-700"
          disabled={pending}
          onClick={() => {
            if (!window.confirm(`Cancel parcel ${shipment.tracking} at ${shipment.courierLabel}? This only works before they pick it up.`)) return;
            start(async () => {
              const r = await cancelShipment(orderId);
              if (r.ok) {
                toast.success("Shipment cancelled");
                if (r.data.warning) toast.warning(r.data.warning, { duration: 10_000 });
              } else toast.error(r.error, { duration: 10_000 });
            });
          }}
        >
          <X className="size-3.5" /> Cancel shipment
        </Button>
      </div>
    </div>
  );
}
