import Link from "next/link";
import { BagLink } from "./bag-link";
import { Wordmark } from "./wordmark";

const nav = [
  { href: "/products", label: "Shop" },
  { href: "/categories/hoodies", label: "Hoodies" },
  { href: "/categories/t-shirts", label: "Tees" },
  { href: "/categories/caps", label: "Caps" },
];

export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-hv-green-ink text-white [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-white">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 md:px-10">
        <nav aria-label="Shop navigation" className="hidden gap-4 md:flex lg:gap-8">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="flex min-h-11 items-center type-eyebrow text-[0.7rem] opacity-90 transition-opacity hover:opacity-100">
              {item.label}
            </Link>
          ))}
        </nav>
        <Link href="/" aria-label="HOVEST home" className="flex min-h-11 items-center text-base lg:absolute lg:left-1/2 lg:-translate-x-1/2">
          <Wordmark />
        </Link>
        <BagLink />
      </div>
    </header>
  );
}
