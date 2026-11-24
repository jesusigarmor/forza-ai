import { z } from "zod";

/**
 * Server environment, validated on first use (not at import time), so tooling
 * that imports server modules without a full environment doesn't crash.
 */
const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "Neon pooled connection string"),
  BETTER_AUTH_SECRET: z.string().min(32, "Generate with: openssl rand -base64 32"),
  BETTER_AUTH_URL: z.url(),
  // Optional: without them, "Continue with Google" is hidden and email + password still works.
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  // Encrypts users' connector credentials. 32 bytes, base64.
  ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, "base64").length === 32, "Must be 32 bytes, base64 (openssl rand -base64 32)"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const parsed = serverEnvSchema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(
        `Invalid or missing environment variables (see .env.local.example):\n${z.prettifyError(parsed.error)}`,
      );
    }
    cached = parsed.data;
  }
  return cached;
}

export function isGoogleEnabled(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/** Coach (Claude) settings. Without a key the dashboard falls back to a summary built from the numbers. */
export type CoachProvider = "anthropic" | "ollama" | "none";

export function coachConfig() {
  const apiKey = process.env.ANTHROPIC_API_KEY || undefined;
  const budget = Number(process.env.COACH_MONTHLY_BUDGET_USD);
  const explicit = process.env.COACH_PROVIDER;
  // COACH_PROVIDER wins; otherwise Claude when a key is set, else a local Ollama when configured.
  const provider: CoachProvider =
    explicit === "anthropic" || explicit === "ollama"
      ? explicit
      : apiKey
        ? "anthropic"
        : process.env.OLLAMA_URL
          ? "ollama"
          : "none";
  return {
    provider,
    /** Local models through Ollama (development only: Vercel can't reach your machine) */
    ollamaUrl: (process.env.OLLAMA_URL || "http://localhost:11434").replace(/\/$/, ""),
    ollamaModel: process.env.OLLAMA_MODEL || "qwen3:30b",
    apiKey,
    /** Needed when the API key isn't scoped to a workspace (Console → Settings → Workspaces) */
    workspaceId: process.env.ANTHROPIC_WORKSPACE_ID || undefined,
    model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
    monthlyBudgetUsd: Number.isFinite(budget) && budget > 0 ? budget : 1,
  };
}
