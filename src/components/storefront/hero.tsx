"use client";

import Link from "next/link";
import { ArrowDown, ArrowUpRight, Pause, Play } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";

const motionQuery = "(prefers-reduced-motion: no-preference)";
const poster = "/brand/videos/rul3ue9t7oo3-poster.jpg";

function subscribeToMotionPreference(onChange: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function Hero() {
  const video = useRef<HTMLVideoElement>(null);
  const allowMotion = useSyncExternalStore(subscribeToMotionPreference, () => window.matchMedia(motionQuery).matches, () => false);
  const [playing, setPlaying] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  function toggleVideo() {
    if (!video.current) return;
    if (video.current.paused) {
      void video.current.play().catch(() => setPlaying(false));
    } else {
      video.current.pause();
    }
  }

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-hv-green-ink text-white md:grid md:min-h-[calc(min(720px,90svh)_-_var(--storefront-header-height))] md:grid-cols-[1.1fr_1fr]">
      <div className="absolute inset-0 -z-10 overflow-hidden bg-hv-green-deep md:relative md:col-start-2 md:row-start-1">
        <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${poster})` }} />
        {allowMotion && !videoFailed && (
          <video
            ref={video}
            className="absolute inset-0 size-full object-cover"
            src="/brand/videos/rul3ue9t7oo3.mp4"
            poster={poster}
            autoPlay
            muted
            loop
            playsInline
            aria-hidden="true"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onError={() => setVideoFailed(true)}
          />
        )}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-hv-green-ink via-hv-green-ink/75 to-hv-green-ink/15 md:from-hv-green-ink/35 md:via-transparent md:to-transparent" />
      </div>

      <div className="relative flex min-h-[calc(min(640px,100svh)_-_var(--storefront-header-height))] flex-col justify-end px-5 pt-12 pb-16 md:col-start-1 md:row-start-1 md:justify-center md:py-28 md:pr-8 md:pl-10 xl:pl-[max(2.5rem,calc((100vw-1360px)/2))]">
        <p className="type-eyebrow text-hv-lime">FW26/27 · Urban Legacy</p>
        <h1 id="hero-title" className="type-display mt-6 text-[clamp(2rem,9.5vw,4rem)] leading-[1.08] md:text-[clamp(2rem,4.7vw,5rem)]">
          <span className="block">Wear</span>{" "}
          <span className="block">your</span>{" "}
          <span className="block">narrative</span>
        </h1>
        <p className="mt-6 max-w-sm text-base leading-relaxed text-white/85">Heavyweight cotton. Oversized fits. Express yourself in every colour.</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href="/products" className="inline-flex min-h-12 items-center gap-3 rounded-full bg-hv-bone px-6 py-4 type-eyebrow text-hv-green-ink hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            Shop the drop <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
          <a href="#new-arrivals" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/65 px-5 py-4 type-eyebrow hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            New arrivals <ArrowDown size={16} aria-hidden="true" />
          </a>
        </div>
      </div>

      {allowMotion && !videoFailed && (
        <button type="button" onClick={toggleVideo} aria-label={playing ? "Pause campaign film" : "Play campaign film"} className="absolute right-5 bottom-5 z-10 flex size-11 items-center justify-center rounded-full border border-white/70 bg-hv-green-ink/80 text-white hover:bg-hv-green-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white md:right-10 md:bottom-10">
          {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>
      )}
    </section>
  );
}
