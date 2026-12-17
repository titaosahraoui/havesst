# HOVEST: Art Direction

**Concept: "Studio Drop".** The website should feel like the FW26/27 campaign posts: product on a
quiet grey studio backdrop, framed by big rounded white cards, with one strong brand green
and wide techno type. Calm and premium, with colour coming from the clothes (15 hoodie colourways,
lavender and lime campaigns) and never from the UI.

## 1. Colour

| Token | Hex | Use |
|---|---|---|
| `hv-green` | `#0c6050` | Logo green. Primary buttons, links, active states, footer |
| `hv-green-deep` | `#073d33` | Hover / pressed, headings on light |
| `hv-green-ink` | `#04231d` | Hero overlays, dark sections |
| `hv-bone` | `#f3f1ea` | Page background (storefront) |
| `hv-studio` | `#e6e6e3` | Product image backdrops, alternating sections |
| `hv-ink` | `#0d1110` | Body text |
| `hv-lavender` | `#bfaef5` | Campaign accent ("Feel like a brand new person") |
| `hv-lime` | `#c8f59e` | Campaign accent ("Energy"), small highlights |

Rule: at most **one** campaign accent per screen. The UI is green + neutrals, and the product supplies the colour.

## 2. Typography

| Role | Font | Notes |
|---|---|---|
| Display (`.type-display`) | **Michroma** (Google Fonts, OFL, free) | Free stand-in for **Preon** (Idealeksis Studio). Both are wide, squared, Eurostile-style techno faces, matching the HOVEST wordmark. Uppercase only, big sizes only (hero, section titles, wordmark). |
| Headline (`.type-headline`) | **Archivo** 800 italic | Matches "Forest Green" / "HovestCollection" on the product cards. Product names, collection titles, prices. |
| Eyebrow (`.type-eyebrow`) | Archivo 700, width 125%, tracked | "URBAN LEGACY", "FW26/27", nav links, buttons. |
| Body | Archivo 400 | Descriptions, forms, admin UI. |
| Data | Geist Mono | Order refs (HV-001001), SKUs, admin numbers. |

If you buy a Preon licence later (from $15 on MyFonts), drop the `.woff2` into `src/app/fonts/`,
load it with `next/font/local` as `--font-michroma`, and nothing else changes.

## 3. Shape & layout

- **Radius:** product imagery uses large radii (`rounded-[2rem]`) like the campaign cards. Controls use pill buttons (`rounded-full`).
- **Grid:** max width 1440px, 20px mobile gutters / 40px desktop. Product grids: 2 → 3 → 4 columns.
- **Imagery:** always on `hv-studio` grey, 3:4 portrait. Lifestyle shots (people, racks) only in campaign bands.
- **Whitespace:** sections breathe (`py-24` / `py-32`). One idea per section.

## 4. Motion (Motion first, GSAP only when needed)

| Pattern | Tool | Spec |
|---|---|---|
| Section / card entrance | Motion `<Reveal>` | fade + 24px rise, 0.8s, `cubic-bezier(0.22,1,0.36,1)`, once |
| Hero headline | Motion | word-by-word mask reveal, 120ms stagger |
| Hero video | Motion `useScroll` | slow scale 1 → 1.12 + fade on scroll |
| Image hover | CSS | scale 1.04 over 700ms |
| Smooth scroll | Lenis | storefront only, never the admin |
| Pinned colourway story (later) | GSAP ScrollTrigger | pin the hoodie, cycle the 15 colourways on scroll |

Everything respects `prefers-reduced-motion`.

## 5. Admin dashboard

Same tokens, quieter: white cards on `#f7f7f5`, green only for primary actions and the
active nav item, status badges (pending = amber, confirmed = green, cancelled = red),
Geist Mono for numbers. No smooth scroll, no decorative motion, just fast tables.

## 6. Asset notes

- `public/brand/photos/*.webp` are 1600px WebP versions of the campaign JPGs (40 MB down to 7 MB).
- The current logo file is only 150×150 px. **Ask your designer for an SVG of the wordmark.** Until then
  the site uses a Michroma text wordmark (`<Wordmark />`).
- Most campaign images are finished posters with text baked in. For the shop grid you'll want
  clean product-only shots (front + back on grey) per colourway.
- Some videos have burned-in captions. The hero uses `rul3ue9t7oo3.mp4` (no caption).
