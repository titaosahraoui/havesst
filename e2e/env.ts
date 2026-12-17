// Values set by scripts/e2e.mjs (or the CI workflow) for the test run.
export const env = {
  supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL"),
  publishableKey: required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
  secretKey: required("SUPABASE_SECRET_KEY"),
  password: required("E2E_PASSWORD"),
};

export const users = {
  admin: "e2e-admin@example.test",
  staff: "e2e-staff@example.test",
};

// Test phone numbers (valid Algerian mobile format, never real customers).
export const phones = {
  buyer: "0550000011",
  repeat: "0550000022",
  courier: "0550000033",
  blocked: "0550000099",
};

function required(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set. Run the tests with "pnpm test:e2e".`);
  return v;
}

// Safety net: tests create users and orders, so they must never reach the real shop.
export function assertLocalSupabase(url: string) {
  const host = new URL(url).hostname;
  if (!["127.0.0.1", "localhost", "kong", "host.docker.internal"].includes(host)) {
    throw new Error(`Refusing to run end-to-end tests against ${host}: use the local Supabase from "pnpm test:e2e".`);
  }
}
