"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { saveCourierAssignment } from "@/actions/admin/courier-assignment";
import { sendToCourier } from "@/actions/admin/courier";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/money";
import type { AssignmentOption } from "@/lib/admin/courier-assignment";
import type { CourierId, DeliveryType, OrderStatus, PickupDesk } from "@/types/database";

export type AssignmentDetails = {
  options: AssignmentOption[];
  assignedCourier: CourierId | null;
  assignedDesk: PickupDesk | null;
  version: number;
  currency: string;
};

export function CourierAssignmentForm({ orderId, status, deliveryType, communeName, requestedCourier, requestedDesk, assignment, lastError }: {
  orderId: string;
  status: OrderStatus;
  deliveryType: DeliveryType;
  communeName: string;
  requestedCourier: CourierId | null;
  requestedDesk: PickupDesk | null;
  assignment: AssignmentDetails;
  lastError: string | null;
}) {
  const savedCourier = assignment.assignedCourier ?? requestedCourier;
  const savedDesk = assignment.assignedDesk ?? requestedDesk;
  const [courier, setCourier] = useState<CourierId | "">(savedCourier ?? "");
  const [deskId, setDeskId] = useState(savedDesk?.id ?? "");
  const [agreement, setAgreement] = useState("");
  const [weight, setWeight] = useState("1");
  const [pending, start] = useTransition();
  const option = assignment.options.find((candidate) => candidate.courier === courier);
  const desk = option?.desks.find((candidate) => candidate.id === deskId);
  const isDesk = deliveryType === "desk";
  const changedDesk = isDesk && (!savedDesk || !desk || desk.courier !== savedDesk.courier || desk.id !== savedDesk.id || desk.address !== savedDesk.address || desk.name !== savedDesk.name || desk.communeId !== savedDesk.communeId);
  const changed = courier !== savedCourier || changedDesk;
  const canSave = Boolean(option && (!isDesk || (desk && (!changedDesk || agreement.trim()))));
  const canSend = (status === "confirmed" || status === "processing") && Boolean(option) && !changed;
  const selectClass = "h-9 w-full rounded-md border bg-white px-2 text-sm";

  return <div className="space-y-4 text-sm">
    {lastError ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-900">Last attempt failed: {lastError}</p> : null}
    <div className="space-y-1.5">
      <Label htmlFor="assigned-carrier">Assigned carrier</Label>
      <select id="assigned-carrier" className={selectClass} value={courier} onChange={(e) => { setCourier(e.target.value as CourierId); setDeskId(""); setAgreement(""); }}>
        <option value="">Choose a carrier</option>
        {savedCourier && !assignment.options.some((candidate) => candidate.courier === savedCourier) ? <option value={savedCourier} disabled>Current carrier (unavailable)</option> : null}
        {assignment.options.map((candidate) => <option key={candidate.courier} value={candidate.courier}>{candidate.label} ({candidate.cost == null ? "cost unavailable" : formatMoney(candidate.cost, assignment.currency)})</option>)}
      </select>
      <p>Estimated provider cost: {option?.cost == null ? "Unavailable" : formatMoney(option.cost, assignment.currency)}</p>
    </div>
    {isDesk && option ? <div className="space-y-1.5">
      <Label htmlFor="assigned-desk">Replacement pickup agency</Label>
      <select id="assigned-desk" className={selectClass} value={deskId} onChange={(e) => { setDeskId(e.target.value); setAgreement(""); }}>
        <option value="">Choose a pickup agency</option>
        {option.desks.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.address}</option>)}
      </select>
      {changedDesk && desk ? <div className="space-y-1.5">
        <Label htmlFor="customer-agreement">Customer agreement to changed pickup location</Label>
        <Input id="customer-agreement" value={agreement} maxLength={500} onChange={(e) => setAgreement(e.target.value)} placeholder="Record how the customer agreed" />
      </div> : null}
    </div> : null}
    <Button disabled={pending || !canSave} variant="outline" onClick={() => start(async () => {
      if (!option) return;
      const result = await saveCourierAssignment(orderId, { courier: option.courier, deskId: isDesk ? deskId : null, agreement, version: assignment.version });
      if (result.ok) toast.success("Assignment saved"); else toast.error(result.error);
    })}>Save assignment</Button>
    {status === "pending" ? <p className="text-muted-foreground">Confirm the order by phone first, then send it to a courier from here.</p> : null}
    {status === "confirmed" || status === "processing" ? <div className="space-y-2">
      <Label htmlFor="courier-weight">Weight (kg)</Label>
      <Input id="courier-weight" type="number" min={0.1} max={30} step={0.1} value={weight} onChange={(e) => setWeight(e.target.value)} />
      <Button disabled={pending || !canSend} onClick={() => start(async () => {
        if (!savedCourier) return;
        const result = await sendToCourier(orderId, { courier: savedCourier, communeName: savedDesk?.communeName ?? communeName, weightKg: Number(weight), deskId: savedDesk?.id ?? null });
        if (result.ok) {
          toast.success(`Sent to ${option?.label}: ${result.data.tracking}`);
          if (result.data.warning) toast.warning(result.data.warning);
        } else toast.error(result.error);
      })}>Send to {option?.label ?? "courier"}</Button>
      <p className="text-xs text-muted-foreground">The courier collects the confirmed order total, delivery included.</p>
    </div> : null}
  </div>;
}
