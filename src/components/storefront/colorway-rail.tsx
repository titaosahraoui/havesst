import Image from "next/image";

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
    <section aria-labelledby="colourways-title" className="bg-hv-studio py-16 md:py-24">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10">
        <div>
          <p className="type-eyebrow text-hv-green">HovestCollection</p>
          <h2 id="colourways-title" className="type-headline mt-3 text-5xl text-hv-green-ink md:text-7xl">Urban Legacy</h2>
          <p className="mt-4 max-w-md text-muted-foreground">100% premium cotton · 340 GSM · boxy oversized fit · unisex.</p>
        </div>
      </div>
      <div tabIndex={0} role="region" aria-label="Urban Legacy colourways" className="mx-auto mt-10 flex max-w-[1440px] snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-5 px-5 pb-6 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-hv-green md:scroll-px-10 md:px-10">
        {colourways.map(([name, photo]) => (
          <figure key={photo} className="w-[72vw] shrink-0 snap-start sm:w-[42vw] lg:w-[24vw] xl:max-w-[330px]">
            <div className="overflow-hidden rounded-[2rem] bg-white">
              <Image
                src={`/brand/photos/${photo}.webp`}
                alt={`Urban Legacy hoodie in ${name}`}
                width={1200}
                height={1600}
                sizes="(min-width: 1024px) 24vw, (min-width: 640px) 42vw, 72vw"
                className="aspect-[3/4] w-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-hv motion-safe:hover:scale-[1.04]"
              />
            </div>
            <figcaption className="type-headline mt-4 text-2xl text-hv-green">{name}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
