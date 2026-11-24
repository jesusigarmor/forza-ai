/**
 * Diagnoses the Garmin token exchange with a few request variants.
 * Reads GARMIN_DEBUG_API_KEY from .env.local. Prints statuses, content types and error messages only:
 * tokens and the key are never printed. Usage: npm run garmin:probe
 */
import { config } from "dotenv";

config({ path: ".env.local" });

const URL = "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token";
const key = process.env.GARMIN_DEBUG_API_KEY?.trim();
if (!key) {
  console.error("Add GARMIN_DEBUG_API_KEY=<your key> to .env.local first (remove it afterwards).");
  process.exit(1);
}

const redact = (text: string) =>
  text
    .split(key)
    .join("<key>")
    .replace(/[\w\-.~+/=]{24,}/g, (m) => `<redacted ${m.length} chars>`)
    .slice(0, 400);

const variants: Array<{ name: string; init: RequestInit }> = [
  { name: "current (Accept */*, no body)", init: { method: "POST", headers: { Accept: "*/*" } } },
  {
    name: "curl-like (User-Agent curl, Content-Length 0)",
    init: { method: "POST", headers: { Accept: "*/*", "User-Agent": "curl/8.7.1" }, body: "" },
  },
  {
    name: "JSON body {}",
    init: { method: "POST", headers: { Accept: "*/*", "Content-Type": "application/json" }, body: "{}" },
  },
  {
    name: "form body",
    init: {
      method: "POST",
      headers: { Accept: "*/*", "Content-Type": "application/x-www-form-urlencoded" },
      body: "",
    },
  },
  { name: "Accept application/json", init: { method: "POST", headers: { Accept: "application/json" } } },
];

async function main() {
  console.log(`Key length: ${key?.length}, starts with "${key?.slice(0, 3)}…", has spaces: ${/\s/.test(key ?? "")}\n`);
  for (const { name, init } of variants) {
    const headers = { ...(init.headers as Record<string, string>), Authorization: `ApiKey ${key}` };
    try {
      const res = await fetch(URL, { ...init, headers, signal: AbortSignal.timeout(15_000) });
      const text = await res.text();
      const type = res.headers.get("content-type") ?? "(none)";
      let shape = `text, ${text.length} chars`;
      try {
        shape = `JSON keys: ${Object.keys(JSON.parse(text)).join(", ")}`;
      } catch {}
      console.log(`${res.ok ? "✔" : "✖"} ${name}\n   ${res.status} ${type}`);
      console.log(res.ok ? `   body shape: ${shape}` : `   body: ${redact(text) || "(empty)"}`);
    } catch (error) {
      console.log(`✖ ${name}\n   ${error instanceof Error ? error.message : error}`);
    }
    console.log();
  }
}

main();
