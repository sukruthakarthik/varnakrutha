#!/usr/bin/env node
/**
 * Quick local testing on sample data, without touching the real Supabase database.
 *
 *   npm run dev:mock                  start on http://localhost:3000
 *   npm run dev:mock -- --fresh       start over with the original sample data
 *   npm run dev:mock -- --port 4000   use another port
 *   npm run dev:mock -- --payments manual   try the UPI checkout (or "razorpay"; default "off")
 *
 * Data is kept in .data/db.json between runs (it's git-ignored). Photos uploaded while testing are saved in
 * public/artworks/<artist>/ next to the sample images: don't commit those.
 * Admin sign-in: open /admin/login and use the password below with the email box left empty.
 */
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};

const port = option("port", "3000");
const payments = option("payments", "off");
const ADMIN_PASSWORD = "testing123";

if (!["off", "manual", "razorpay"].includes(payments)) {
  console.error(`--payments must be off, manual or razorpay (got "${payments}")`);
  process.exit(1);
}

if (!existsSync(path.join(root, "node_modules", "next"))) {
  console.error('Packages aren\'t installed yet. Run "npm install" first, then try again.');
  process.exit(1);
}

if (args.includes("--fresh")) {
  rmSync(path.join(root, ".data"), { recursive: true, force: true });
  console.log("Sample data reset.");
}

// Values set here win over .env.local (Next.js never overrides variables that are already set),
// so the app runs on sample data even if .env.local points at the real Supabase.
const env = {
  ...process.env,
  NODE_ENV: "development",
  NEXT_PUBLIC_DATA_SOURCE: "mock",
  NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`,
  NEXT_PUBLIC_DEFAULT_ARTIST_SLUG: "sukrutha",
  NEXT_PUBLIC_PAYMENTS_MODE: payments,
  // Blank, so nothing can reach the real database or payment accounts by mistake.
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  RAZORPAY_WEBHOOK_SECRET: "",
  // Local-only test credentials. A fixed secret keeps you signed in across restarts.
  ADMIN_PASSWORD,
  ADMIN_SESSION_SECRET: "local-testing-only-session-secret-0123456789abcdef",
  LAB_LINK_SECRET: "local-testing-only-lab-link-secret-0123456789abcdef",
};

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next", { paths: [root] });

console.log(`
  Varnakrutha, sample data (nothing here touches the live site)

  Site:    http://localhost:${port}
  Admin:   http://localhost:${port}/admin/login
           leave email empty, password: ${ADMIN_PASSWORD}
  Payments: ${payments}

  Stop with Ctrl+C. Start over with: npm run dev:mock -- --fresh
`);

const child = spawn(process.execPath, [nextBin, "dev", "--port", port], { cwd: root, env, stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
