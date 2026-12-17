import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { CourierError, getCourier } from "@/lib/couriers";

// The courier's own shipping label. Opens their PDF link, or streams the PDF
// (NOEST), so the API keys never reach the browser.
export async function GET(_request: Request, { params }: RouteContext<"/admin/courier/label/[orderId]">) {
  const { supabase } = await requireAdmin();
  const { orderId } = await params;
  if (!z.uuid().safeParse(orderId).success) return new Response("Invalid order.", { status: 400 });

  const { data: order } = await supabase
    .from("orders")
    .select("reference, courier, courier_tracking, courier_shipment_id, courier_label_url")
    .eq("id", orderId)
    .maybeSingle();
  const courier = order?.courier ? getCourier(order.courier) : null;
  if (!order?.courier_tracking || !courier) return new Response("This order hasn't been sent to a courier.", { status: 404 });

  try {
    const label = await courier.getLabel({ tracking: order.courier_tracking, shipmentId: order.courier_shipment_id, labelUrl: order.courier_label_url });
    if (!label) return new Response(`${courier.label} has no label API: print it from their dashboard (tracking ${order.courier_tracking}).`, { status: 404 });
    if ("url" in label) {
      if (!/^https:\/\//.test(label.url)) return new Response("The courier returned an invalid label link.", { status: 502 });
      return Response.redirect(label.url, 302);
    }
    return new Response(label.pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${order.reference}-${courier.id}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    const message = e instanceof CourierError ? e.message : "Couldn't get the label from the courier.";
    return new Response(message, { status: 502 });
  }
}
