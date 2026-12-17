import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { Wordmark } from "@/components/storefront/wordmark";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };

export default function AdminLoginPage() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-hv-green lg:block">
        <video
          className="absolute inset-0 size-full object-cover opacity-40 mix-blend-luminosity"
          src="/brand/videos/wm16hfb4oq3q.mp4"
          poster="/brand/videos/wm16hfb4oq3q-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
        />
        <div className="relative flex h-full items-center justify-center text-white">
          <Wordmark tagline className="text-3xl xl:text-5xl" />
        </div>
      </div>
      <div className="flex items-center justify-center p-8">
        <div className="w-full max-w-sm">
          <p className="type-eyebrow text-hv-green">Dashboard</p>
          <h1 className="type-headline mt-2 text-5xl">Sign in</h1>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
