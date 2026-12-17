"use client";

import Link from "next/link";
import { motion, useScroll, useTransform, useReducedMotion } from "motion/react";
import { useRef } from "react";

// Full-bleed campaign video, slow parallax and a staggered wide headline.
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.12]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  const words = ["Wear", "your", "narrative"];

  return (
    <section ref={ref} className="relative h-[100svh] min-h-[640px] overflow-hidden bg-hv-green-ink text-white">
      <motion.video
        style={{ scale }}
        className="absolute inset-0 size-full object-cover opacity-70"
        src="/brand/videos/rul3ue9t7oo3.mp4"
        poster="/brand/videos/rul3ue9t7oo3-poster.jpg"
        autoPlay
        muted
        loop
        playsInline
      />
      <div className="absolute inset-0 bg-gradient-to-t from-hv-green-ink via-hv-green-ink/30 to-transparent" />

      <motion.div style={{ opacity: fade }} className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-end px-5 pb-16 md:px-10 md:pb-24">
        <p className="type-eyebrow mb-6 text-hv-lime">FW26/27 · Urban Legacy</p>
        <h1 className="type-display text-[13vw] leading-[0.9] md:text-[8.5vw]">
          {words.map((w, i) => (
            <span key={w} className="block overflow-hidden">
              <motion.span
                className="block"
                initial={reduce ? false : { y: "110%" }}
                animate={{ y: 0 }}
                transition={{ duration: 1, delay: 0.15 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
              >
                {w}
              </motion.span>
            </span>
          ))}
        </h1>
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link href="/products" className="rounded-full bg-white px-7 py-4 type-eyebrow text-hv-green-ink transition-transform hover:scale-[1.03]">
            Shop the drop
          </Link>
          <Link href="/categories/hoodies" className="rounded-full border border-white/40 px-7 py-4 type-eyebrow transition-colors hover:bg-white/10">
            15 colourways
          </Link>
        </div>
      </motion.div>
    </section>
  );
}
