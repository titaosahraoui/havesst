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
    <header className="fixed inset-x-0 top-0 z-50 mix-blend-difference text-white">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 md:px-10">
        <nav className="hidden gap-8 md:flex">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="type-eyebrow text-[0.7rem] opacity-90 transition-opacity hover:opacity-100">
              {item.label}
            </Link>
          ))}
        </nav>
        <Link href="/" aria-label="HOVEST home" className="text-base md:absolute md:left-1/2 md:-translate-x-1/2">
          <Wordmark />
        </Link>
        <BagLink />
      </div>
    </header>
  );
}
