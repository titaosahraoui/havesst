#!/usr/bin/env node
// End-to-end tests against a throwaway local Supabase (Docker), never the real shop.
//
//   pnpm test:e2e                 reset the local database, build, run all tests
//   pnpm test:e2e --skip-build    reuse the last test build (.next-e2e)
//   pnpm test:e2e -- --ui         extra arguments go to Playwright
//
// Needs Docker running. Stop the local database afterwards with: npx supabase stop
import { execSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";

const SUPABASE = process.env.SUPABASE_CLI ?? "npx supabase";
const PORT = process.env.E2E_PORT ?? "3100";
const args = process.argv.slice(2).filter((a) => a !== "--");
const skipBuild = args.includes("--skip-build");
const playwrightArgs = args.filter((a) => a !== "--skip-build");

const sh = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", shell: true, ...opts });

function status() {
  try {
    const out = execSync(`${SUPABASE} status -o json`, { stdio: ["ignore", "pipe", "ignore"], shell: true }).toString();
    return JSON.parse(out.slice(out.indexOf("{")));
  } catch {
    return null;
  }
}

let s = status();
if (!s?.API_URL) {
  console.log("Starting local Supabase (first run downloads Docker images)…");
  sh(`${SUPABASE} start`);
  s = status();
}
if (!s?.API_URL) throw new Error("Local Supabase didn't start. Is Docker running?");

const apiUrl = s.API_URL;
const host = new URL(apiUrl).hostname;
if (!["127.0.0.1", "localhost"].includes(host)) throw new Error(`Refusing: ${apiUrl} is not a local Supabase.`);

console.log("Resetting the local test database (migrations + seed)…");
sh(`${SUPABASE} db reset`); // the local stack is the default target

// Everything the app needs, pointing at the local stack. These override .env.local,
// because Next.js never replaces variables that are already set.
const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: apiUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: s.PUBLISHABLE_KEY ?? s.ANON_KEY,
  SUPABASE_SECRET_KEY: s.SECRET_KEY ?? s.SERVICE_ROLE_KEY,
  NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
  RESEND_API_KEY: "re_e2e_not_used",
  ORDER_NOTIFICATION_EMAIL: "orders@example.test",
  EMAIL_DRY_RUN: "true",
  // The fake courier: no network calls, no real courier keys needed.
  COURIER_TEST_MODE: "true",
  NEXT_DIST_DIR: ".next-e2e",
  E2E_PORT: PORT,
  E2E_PASSWORD: process.env.E2E_PASSWORD ?? randomBytes(18).toString("base64url"),
};

if (!skipBuild) {
  console.log("Building the shop against the local database (.next-e2e)…");
  sh("pnpm exec next build", { env });
}

const run = spawnSync("pnpm", ["exec", "playwright", "test", ...playwrightArgs], { stdio: "inherit", shell: true, env });
process.exit(run.status ?? 1);
