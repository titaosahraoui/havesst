import { Body, Button, Column, Container, Head, Heading, Hr, Html, Preview, Row, Section, Text } from "react-email";

export type CustomerOrderEmailProps = {
  kind: "received" | "confirmed";
  reference: string;
  customerName: string;
  delivery: string;
  address: string;
  items: { name: string; variant?: string | null; quantity: number; lineTotal: string }[];
  subtotal: string;
  shipping: string;
  total: string;
  trackUrl: string;
  contactPhone: string | null;
};

const green = "#0c6050";
const ink = "#0d1110";
const muted = "#5d6461";

const copy = {
  received: {
    preview: (ref: string) => `We received your order ${ref}`,
    title: "Thank you, we received your order",
    body: "We'll call you soon to confirm it. Please keep your phone nearby: your order is prepared only after this call.",
  },
  confirmed: {
    preview: (ref: string) => `Your order ${ref} is confirmed`,
    title: "Your order is confirmed",
    body: "We're preparing your parcel. You'll pay in cash when it's delivered. You can follow it anytime with your order number and phone.",
  },
} as const;

// Sent to the customer (only when they gave an email at checkout).
export default function CustomerOrderEmail(props: CustomerOrderEmailProps) {
  const c = copy[props.kind];
  const firstName = props.customerName.trim().split(/\s+/)[0];
  return (
    <Html>
      <Head />
      <Preview>{c.preview(props.reference)}</Preview>
      <Body style={{ backgroundColor: "#f3f1ea", fontFamily: "Helvetica, Arial, sans-serif", color: ink }}>
        <Container style={{ maxWidth: 560, margin: "32px auto", backgroundColor: "#ffffff", borderRadius: 24, overflow: "hidden" }}>
          <Section style={{ backgroundColor: green, padding: "28px 32px" }}>
            <Text style={{ margin: 0, color: "#ffffff", fontSize: 22, letterSpacing: 6, fontWeight: 700 }}>HOVEST</Text>
            <Text style={{ margin: "4px 0 0", color: "#bfe3d8", fontSize: 10, letterSpacing: 4 }}>WEAR YOUR NARRATIVE</Text>
          </Section>

          <Section style={{ padding: "28px 32px 8px" }}>
            <Text style={{ margin: 0, fontSize: 11, letterSpacing: 3, color: green, fontWeight: 700 }}>ORDER {props.reference}</Text>
            <Heading style={{ margin: "8px 0 0", fontSize: 26, fontStyle: "italic", fontWeight: 800 }}>{c.title}</Heading>
            <Text style={{ color: muted, margin: "12px 0 0" }}>
              {firstName ? `Hi ${firstName}, ` : ""}
              {c.body}
            </Text>
          </Section>

          <Section style={{ padding: "8px 32px" }}>
            {props.items.map((item, i) => (
              <Row key={i} style={{ borderBottom: "1px solid #ebe9e2" }}>
                <Column style={{ padding: "10px 0" }}>
                  <Text style={{ margin: 0, fontWeight: 700 }}>{item.quantity} × {item.name}</Text>
                  {item.variant ? <Text style={{ margin: 0, color: muted, fontSize: 13 }}>{item.variant}</Text> : null}
                </Column>
                <Column align="right" style={{ padding: "10px 0", fontWeight: 700 }}>{item.lineTotal}</Column>
              </Row>
            ))}
            <Text style={{ margin: "12px 0 0", color: muted }}>Subtotal {props.subtotal} · Delivery {props.shipping}</Text>
            <Text style={{ margin: "4px 0 0", fontSize: 20, fontWeight: 800 }}>To pay on delivery: {props.total}</Text>
          </Section>

          <Hr style={{ borderColor: "#ebe9e2", margin: "20px 32px" }} />

          <Section style={{ padding: "0 32px" }}>
            <Text style={{ margin: 0, fontSize: 11, letterSpacing: 3, color: green, fontWeight: 700 }}>DELIVERY</Text>
            <Text style={{ margin: "6px 0 0", fontWeight: 700 }}>{props.delivery}</Text>
            <Text style={{ margin: "4px 0 0", whiteSpace: "pre-line" }}>{props.address}</Text>
          </Section>

          <Section style={{ padding: "24px 32px 8px" }}>
            <Button href={props.trackUrl} style={{ backgroundColor: green, color: "#ffffff", padding: "14px 22px", borderRadius: 999, fontWeight: 700, fontSize: 14 }}>
              Track my order
            </Button>
          </Section>

          <Section style={{ padding: "8px 32px 32px" }}>
            <Text style={{ margin: 0, color: muted, fontSize: 13 }}>
              {props.contactPhone ? `Questions? Call us on ${props.contactPhone}, or just reply to this email.` : "Questions? Just reply to this email."}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

CustomerOrderEmail.PreviewProps = {
  kind: "received",
  reference: "HV-001001",
  customerName: "Sample Customer",
  delivery: "Home delivery",
  address: "12 Rue Exemple\nBab Ezzouar, 16 Alger",
  items: [
    { name: "Urban Legacy Hoodie", variant: "Forest Green / L", quantity: 1, lineTotal: "5 500 DA" },
    { name: "Horizon Chaser Cap", variant: "Bone / One size", quantity: 2, lineTotal: "4 400 DA" },
  ],
  subtotal: "9 900 DA",
  shipping: "400 DA",
  total: "10 300 DA",
  trackUrl: "http://localhost:3000/track?ref=HV-001001",
  contactPhone: "0550 00 00 00",
} satisfies CustomerOrderEmailProps;
