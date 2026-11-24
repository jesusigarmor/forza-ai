/**
 * Creates the first admin invite code and prints it.
 * Usage: npm run seed:admin   (reads .env.local)
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  const { createInviteCode } = await import("../src/server/services/invites");
  const label = process.env.ADMIN_EMAIL ? `Admin (${process.env.ADMIN_EMAIL})` : "Admin";
  const { code, invite } = await createInviteCode({ label, role: "admin" });

  console.log("\nAdmin invite code (shown once, valid for 7 days):\n");
  console.log(`  ${code}\n`);
  console.log("Open http://localhost:3000/join, enter the code, then sign up with Google or email.");
  console.log(`Expires: ${invite.expiresAt.toISOString()}\n`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
