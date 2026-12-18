import Link from "next/link";
import { getStoreContact } from "@/lib/store/contact";
import { Wordmark } from "./wordmark";

export async function SiteFooter() {
  const { whatsappUrl } = await getStoreContact();
  return (
    <footer className="bg-hv-green pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-white">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center gap-6 px-5 py-20 md:px-10">
        <Wordmark tagline className="text-4xl md:text-6xl" />
        <nav aria-label="Customer service" className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/80">
          <Link href="/track" className="hover:text-white">Track my order</Link>
          {whatsappUrl ? (
            <a href={whatsappUrl} target="_blank" rel="noreferrer" className="hover:text-white">WhatsApp</a>
          ) : null}
          <Link href="/products" className="hover:text-white">Shop</Link>
        </nav>
        <p className="text-sm text-white/60">© HOVEST. All rights reserved.</p>
      </div>
    </footer>
  );
}
