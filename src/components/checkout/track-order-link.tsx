"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

// The success page shell is prerendered, so the order number isn't in the HTML.
// Read it from the address bar on click: works even before the page finishes streaming.
export function TrackOrderLink() {
  const router = useRouter();
  return (
    <Button
      nativeButton={false}
      variant="outline"
      className="h-12 rounded-full px-8"
      render={
        <Link
          href="/track"
          onClick={(e) => {
            const ref = new URLSearchParams(window.location.search).get("ref");
            if (ref && /^HV-\d{6}$/.test(ref)) {
              e.preventDefault();
              router.push(`/track?ref=${ref}`);
            }
          }}
        />
      }
    >
      Track my order
    </Button>
  );
}
