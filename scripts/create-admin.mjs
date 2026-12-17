// Create (or reset) a HOVEST admin account.
//   node scripts/create-admin.mjs you@example.com [admin|staff]
// The password is typed in the terminal (hidden) and never stored in a file.
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const email = (process.argv[2] ?? "").trim().toLowerCase();
const role = process.argv[3] ?? "admin";
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !["admin", "staff"].includes(role)) {
  console.error("Usage: node scripts/create-admin.mjs you@example.com [admin|staff]");
  process.exit(1);
}

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((line) => /^[A-Z0-9_]+=/.test(line))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const secret = env.SUPABASE_SECRET_KEY;
if (!url || !secret?.startsWith("sb_secret_") || secret === "sb_secret_xxx") {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first.");
  process.exit(1);
}

function askHidden(question) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (char) => {
      if (char === "\r" || char === "\n" || char === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        stdout.write("\n");
        resolve(value);
      } else if (char === "\u0003") {
        stdout.write("\n");
        process.exit(130);
      } else if (char === "\u0008" || char === "\u007f") {
        if (value.length > 0) {
          value = value.slice(0, -1);
          stdout.write("\b \b");
        }
      } else {
        value += char;
        stdout.write("*".repeat(char.length));
      }
    };
    stdin.on("data", onData);
  });
}

const password = await askHidden(`Password for ${email} (min. 10 characters): `);
if (password.length < 10) {
  console.error("Password too short. Nothing was changed.");
  process.exit(1);
}
if ((await askHidden("Type it again: ")) !== password) {
  console.error("Passwords don't match. Nothing was changed.");
  process.exit(1);
}

const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

// Reuse the user if the email already exists (then this resets the password).
let userId;
for (let page = 1; !userId; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
  if (data.users.length < 200) break;
}

if (userId) {
  const { error } = await db.auth.admin.updateUserById(userId, { password, email_confirm: true });
  if (error) throw error;
  console.log("Existing user found: password updated.");
} else {
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  userId = data.user.id;
  console.log("User created.");
}

const { error: profileError } = await db
  .from("profiles")
  .upsert({ id: userId, email, role }, { onConflict: "id" });
if (profileError) throw profileError;

console.log(`Done: ${email} is now ${role}. Sign in at /admin/login.`);
