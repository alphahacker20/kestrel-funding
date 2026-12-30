import fs from "node:fs";
import path from "node:path";
import { totp_code, otpauth_url } from "../src/lib/totp";

function read_env(key: string): string {
  if (process.env[key]) return process.env[key]!;
  const file = path.join(process.cwd(), ".env");
  if (!fs.existsSync(file)) return "";
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\r\n]*)"?\s*$/);
    if (m && m[1] === key) return m[2];
  }
  return "";
}

const secret = read_env("ADMIN_TOTP_SECRET");
const email = read_env("ADMIN_EMAIL");
if (!secret) {
  console.error("ADMIN_TOTP_SECRET is not set in .env");
  process.exit(1);
}
const code = totp_code(secret);
const remaining = 30 - Math.floor((Date.now() / 1000) % 30);
console.log(`admin:   ${email}`);
console.log(`code:    ${code}   (valid for ${remaining}s, 30s step)`);
console.log(`otpauth: ${otpauth_url(secret, email)}`);
