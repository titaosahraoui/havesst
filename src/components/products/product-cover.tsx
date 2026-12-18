"use client";

import Image from "next/image";
import { useState } from "react";

export function ProductCover({ src, alt }: { src?: string; alt: string }) {
  const [failedSource, setFailedSource] = useState<string>();

  return (
    <div className="aspect-[3/4] overflow-hidden rounded-[1.5rem] bg-hv-studio">
      {src && failedSource !== src ? (
        <Image
          src={src}
          alt={alt}
          width={900}
          height={1200}
          sizes="(min-width: 1440px) 330px, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
          className="size-full object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-hv motion-safe:group-hover:scale-[1.04]"
          onError={() => setFailedSource(src)}
        />
      ) : (
        <div className="flex size-full items-center justify-center p-4 text-center text-sm text-muted-foreground">
          Photo unavailable
        </div>
      )}
    </div>
  );
}
