import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Row,
  Column,
  Section,
  Text,
} from "react-email";

export type NewOrderEmailProps = {
  reference: string;
  customerName: string;
  customerEmail: string | null;
  delivery: string;
  customerPhone: string;
  address: string;
  notes?: string | null;
  items: { name: string; variant?: string | null; quantity: number; lineTotal: string }[];
  subtotal: string;
  shipping: string;
  total: string;
  manageUrl: string;
};

const green = "#0c6050";
const ink = "#0d1110";

// Sent to the store owner for every new order (status: pending).
export default function NewOrderEmail(props: NewOrderEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{`New order ${props.reference}: ${props.total}`}</Preview>
      <Body style={{ backgroundColor: "#f3f1ea", fontFamily: "Helvetica, Arial, sans-serif", color: ink }}>
        <Container style={{ maxWidth: 560, margin: "32px auto", backgroundColor: "#ffffff", borderRadius: 24, overflow: "hidden" }}>
          <Section style={{ backgroundColor: green, padding: "28px 32px" }}>
            <Text style={{ margin: 0, color: "#ffffff", fontSize: 22, letterSpacing: 6, fontWeight: 700 }}>HOVEST</Text>
            <Text style={{ margin: "4px 0 0", color: "#bfe3d8", fontSize: 10, letterSpacing: 4 }}>WEAR YOUR NARRATIVE</Text>
          </Section>

          <Section style={{ padding: "28px 32px 8px" }}>
            <Heading style={{ margin: 0, fontSize: 26, fontStyle: "italic", fontWeight: 800 }}>New order {props.reference}</Heading>
            <Text style={{ color: "#5d6461", margin: "8px 0 0" }}>Cash on delivery · Status: pending. Call the customer to confirm, then confirm it in the dashboard.</Text>
          </Section>

          <Section style={{ padding: "8px 32px" }}>
            {props.items.map((item, i) => (
              <Row key={i} style={{ borderBottom: "1px solid #ebe9e2" }}>
                <Column style={{ padding: "10px 0" }}>
                  <Text style={{ margin: 0, fontWeight: 700 }}>{item.quantity} × {item.name}</Text>
                  {item.variant ? <Text style={{ margin: 0, color: "#5d6461", fontSize: 13 }}>{item.variant}</Text> : null}
                </Column>
                <Column align="right" style={{ padding: "10px 0", fontWeight: 700 }}>{item.lineTotal}</Column>
              </Row>
            ))}
            <Text style={{ margin: "12px 0 0", color: "#5d6461" }}>Subtotal {props.subtotal} · Shipping {props.shipping}</Text>
            <Text style={{ margin: "4px 0 0", fontSize: 20, fontWeight: 800 }}>Total to collect {props.total}</Text>
          </Section>

          <Hr style={{ borderColor: "#ebe9e2", margin: "20px 32px" }} />

          <Section style={{ padding: "0 32px" }}>
            <Text style={{ margin: 0, fontSize: 11, letterSpacing: 3, color: green, fontWeight: 700 }}>CUSTOMER</Text>
            <Text style={{ margin: "6px 0 0" }}>{props.customerName}<br />{props.customerPhone}{props.customerEmail ? <><br />{props.customerEmail}</> : null}</Text>
            <Text style={{ margin: "16px 0 0", fontSize: 11, letterSpacing: 3, color: green, fontWeight: 700 }}>DELIVERY</Text>
            <Text style={{ margin: "6px 0 0", fontWeight: 700 }}>{props.delivery}</Text>
            <Text style={{ margin: "4px 0 0", whiteSpace: "pre-line" }}>{props.address}</Text>
            {props.notes ? <Text style={{ margin: "12px 0 0", fontStyle: "italic" }}>“{props.notes}”</Text> : null}
          </Section>

          <Section style={{ padding: "24px 32px 32px" }}>
            <Button href={props.manageUrl} style={{ backgroundColor: green, color: "#ffffff", padding: "14px 22px", borderRadius: 999, fontWeight: 700, fontSize: 14 }}>
              Manage order
            </Button>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

NewOrderEmail.PreviewProps = {
  reference: "HV-001001",
  customerName: "Sample Customer",
  customerEmail: null,
  delivery: "Home delivery",
  customerPhone: "+213 000 00 00 00",
  address: "12 Rue Exemple\nBab Ezzouar, 16 Alger",
  notes: "Please call before delivery.",
  items: [
    { name: "Urban Legacy Hoodie", variant: "Forest Green / L", quantity: 1, lineTotal: "5 500 DA" },
    { name: "Horizon Chaser Cap", variant: "Bone / One size", quantity: 2, lineTotal: "4 400 DA" },
  ],
  subtotal: "9 900 DA",
  shipping: "400 DA",
  total: "10 300 DA",
  manageUrl: "http://localhost:3000/admin/orders/sample",
} satisfies NewOrderEmailProps;
