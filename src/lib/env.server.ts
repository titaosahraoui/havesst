import "server-only";
import { z } from "zod";

// Secrets. Importing this file from a Client Component fails the build ("server-only").
const schema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1),
  RESEND_API_KEY: z.string().min(1),
  ORDER_NOTIFICATION_EMAIL: z.email(),
  // Without a verified domain Resend only delivers to your own account address,
  // which is enough for admin order alerts on the free plan.
  EMAIL_FROM: z.string().min(1).default("HOVEST Orders <onboarding@resend.dev>"),
  // Automated tests set this so they never call Resend.
  EMAIL_DRY_RUN: z.stringbool().default(false),
});

let cached: z.infer<typeof schema> | undefined;

export function serverEnv() {
  cached ??= schema.parse(process.env);
  return cached;
}
