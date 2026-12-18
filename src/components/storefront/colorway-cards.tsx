import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const colourways = [
  ["Forest Green", "z1i759tdvq5h"],
  ["Pastel Purple", "v7wespm2upla"],
  ["Choco Brown", "a9lurbuaddhf"],
  ["Sky Blue", "9wegsjk9wgey"],
  ["Cherry Red", "nlifv0hm8vnd"],
  ["Off-White", "a4lubpju691b"],
  ["Royal Blue", "zg8a664tmqey"],
  ["Orange", "wzkivg0wdtw2"],
  ["Black", "jrx25n6jvztf"],
  ["Dark Blue", "fv4z1h1p4yu7"],
  ["Turquoise Blue", "ty7x07mzsaow"],
  ["Laurel Green", "79s7j2b1nlrw"],
  ["Beige", "te9r3l5xu6r7"],
  ["White", "uzcjqnpbea2g"],
  ["Dark Gray", "wyxkhnb6tgah"],
] as const;

export function ColorwayCards({ shopLinks }: { shopLinks?: Record<string, string> | null }) {
  return colourways.map(([name, photo]) => (
    <figure key={photo} className="w-[72vw] shrink-0 snap-start sm:w-[42vw] lg:w-[24vw] xl:max-w-[330px]">
      <div className="overflow-hidden rounded-[2rem] bg-white">
        <Image
          src={`/brand/photos/${photo}.webp`}
          alt={`Urban Legacy hoodie in ${name}`}
          width={1200}
          height={1600}
          sizes="(min-width: 1440px) 330px, (min-width: 1024px) 24vw, (min-width: 640px) 42vw, 72vw"
          className="aspect-[3/4] w-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-hv motion-safe:hover:scale-[1.04]"
        />
      </div>
      <figcaption className="mt-4">
        <p className="type-headline text-2xl text-hv-green">{name}</p>
        {shopLinks?.[name] ? (
          <Link href={shopLinks[name]} prefetch={false} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-hv-green px-4 text-sm font-semibold text-hv-green hover:bg-hv-green hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hv-green">
            Shop {name} <ArrowUpRight size={16} className="shrink-0" aria-hidden="true" />
          </Link>
        ) : (
          <p className="mt-3 flex min-h-11 items-center text-sm text-muted-foreground">
            {shopLinks === undefined ? "Checking availability…" : shopLinks === null ? "Unable to check availability" : "Not available to shop"}
          </p>
        )}
      </figcaption>
    </figure>
  ));
}
