import type { Metadata } from "next";
import { Suspense } from "react";
import { WhatsAppLink } from "@/components/storefront/whatsapp-link";
import { TrackForm } from "@/components/track/track-form";

export const metadata: Metadata = {
  title: "Track my order",
  description: "Check the status of your HOVEST order with your order number and phone.",
  alternates: { canonical: "/track" },
};

export default function TrackPage({ searchParams }: PageProps<"/track">) {
  return (
    <div className="mx-auto max-w-3xl px-5 pt-28 pb-24">
      <p className="type-eyebrow text-hv-green">Cash on delivery</p>
      <h1 className="type-headline mt-3 text-5xl md:text-6xl">Track my order</h1>
      <p className="mt-4 text-muted-foreground">
        Enter the order number from your confirmation and the phone number you ordered with.
      </p>
      <div className="mt-8">
        <Suspense fallback={<TrackForm />}>
          <PrefilledForm searchParams={searchParams} />
        </Suspense>
      </div>
      <div className="mt-10 flex justify-center">
        <WhatsAppLink message="Hello, I have a question about my order." label="Need help? Message us on WhatsApp" />
      </div>
    </div>
  );
}

async function PrefilledForm({ searchParams }: Pick<PageProps<"/track">, "searchParams">) {
  const { ref } = await searchParams;
  return <TrackForm defaultReference={typeof ref === "string" ? ref.slice(0, 12) : ""} />;
}
