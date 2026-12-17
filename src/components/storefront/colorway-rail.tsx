import Image from "next/image";
import { Reveal } from "@/components/animations/reveal";

const colourways = [
  ["Forest Green", "z1i759tdvq5h"],
  ["Pastel Purple", "v7wespm2upla"],
  ["Choco Brown", "a9lurbuaddhf"],
  ["Sky Blue", "9wegsjk9wgey"],
  ["Cherry Red", "nlifv0hm8vnd"],
  ["Off-White", "a4lubpju691b"],
  ["Royal Blue", "zg8a664tmqey"],
  ["Orange", "wzkivg0wdtw2"],
] as const;

// Mirrors the campaign's rounded white "card on studio grey" layout.
export function ColorwayRail() {
  return (
    <section className="bg-hv-studio py-24 md:py-32">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10">
        <Reveal>
          <p className="type-eyebrow text-hv-green">HovestCollection</p>
          <h2 className="type-headline mt-3 text-5xl text-hv-green-ink md:text-7xl">Urban Legacy</h2>
          <p className="mt-4 max-w-md text-muted-foreground">100% premium cotton · 340 GSM · boxy oversized fit · unisex.</p>
        </Reveal>
      </div>
      <div className="mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 md:px-10 [scrollbar-width:none]">
        {colourways.map(([name, photo], i) => (
          <Reveal key={photo} delay={i * 0.05} className="w-[72vw] shrink-0 snap-start sm:w-[42vw] lg:w-[24vw]">
            <figure className="overflow-hidden rounded-[2rem] bg-white">
              <Image
                src={`/brand/photos/${photo}.webp`}
                alt={`Urban Legacy hoodie in ${name}`}
                width={1200}
                height={1600}
                sizes="(min-width: 1024px) 24vw, (min-width: 640px) 42vw, 72vw"
                className="aspect-[3/4] w-full object-cover transition-transform duration-700 ease-hv hover:scale-[1.04]"
              />
            </figure>
            <figcaption className="type-headline mt-4 text-2xl text-hv-green">{name}</figcaption>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
