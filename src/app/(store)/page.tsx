import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/animations/reveal";
import { ColorwayRail } from "@/components/storefront/colorway-rail";
import { Hero } from "@/components/storefront/hero";
import { siteUrl } from "@/lib/store/catalog";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const HERO_POSTER = "/brand/videos/rul3ue9t7oo3-poster.jpg";

export default function HomePage() {
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: "HOVEST",
    slogan: "Wear Your Narrative",
    url: siteUrl("/"),
    logo: siteUrl("/brand/logo-square.png"),
    areaServed: { "@type": "Country", name: "Algeria" },
    currenciesAccepted: "DZD",
    paymentAccepted: "Cash on delivery",
  };
  return (
    <>
      {/* The hero video's poster is the first big thing on screen: fetch it early. React hoists this into <head>. */}
      <link rel="preload" as="image" href={HERO_POSTER} fetchPriority="high" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd).replace(/</g, "\\u003c") }} />
      <Hero />

      <ColorwayRail />

      {/* Campaign: "Feel like a brand new person" (lavender) */}
      <section className="bg-hv-lavender text-hv-green-ink">
        <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-5 py-24 md:grid-cols-2 md:px-10 md:py-32">
          <Reveal>
            <p className="type-eyebrow">New drop</p>
            <h2 className="type-headline mt-4 text-6xl md:text-8xl">Feel like a brand new person</h2>
            <Link href="/products/brand-new-person-hoodie" className="mt-10 inline-block rounded-full bg-hv-green-ink px-7 py-4 type-eyebrow text-white">
              Shop the hoodie
            </Link>
          </Reveal>
          <Reveal delay={0.1}>
            <Image
              src="/brand/photos/r5sith59q6qr.webp"
              alt="Two people wearing the lavender Brand New Person hoodie"
              width={1200}
              height={1500}
              sizes="(min-width: 768px) 50vw, 100vw"
              className="aspect-[4/5] w-full rounded-[2rem] object-cover"
            />
          </Reveal>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-[1440px] px-5 py-24 md:px-10 md:py-32">
        <Reveal>
          <h2 className="type-display text-3xl text-hv-green md:text-5xl">The range</h2>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            { href: "/categories/hoodies", label: "Hoodies", photo: "ek4bs9qt9jn8" },
            { href: "/categories/t-shirts", label: "Tees", photo: "394344445483" },
            { href: "/categories/caps", label: "Caps", photo: "k4ddotddgxzh" },
          ].map((c, i) => (
            <Reveal key={c.href} delay={i * 0.08}>
              <Link href={c.href} className="group block overflow-hidden rounded-[2rem] bg-hv-studio">
                <Image
                  src={`/brand/photos/${c.photo}.webp`}
                  alt={c.label}
                  width={1200}
                  height={1600}
                  sizes="(min-width: 768px) 33vw, 100vw"
                  className="aspect-[3/4] w-full object-cover transition-transform duration-700 ease-hv group-hover:scale-[1.04]"
                />
              </Link>
              <p className="type-headline mt-4 text-3xl">{c.label}</p>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
