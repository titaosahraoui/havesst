import { Wordmark } from "./wordmark";

export function SiteFooter() {
  return (
    <footer className="bg-hv-green text-white">
      <div className="mx-auto flex max-w-[1440px] flex-col items-center gap-6 px-5 py-20 md:px-10">
        <Wordmark tagline className="text-4xl md:text-6xl" />
        <p className="text-sm text-white/60">© HOVEST. All rights reserved.</p>
      </div>
    </footer>
  );
}
