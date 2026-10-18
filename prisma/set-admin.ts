// One-off script to grant or revoke admin access for a user by email.
// Run from the repo root: npm run admin:set -- you@example.com
// Add --revoke to remove admin access instead: npm run admin:set -- you@example.com --revoke
//
// This uses whichever DATABASE_URL is active in your environment. Run it once
// per database you want affected — locally against your dev database, and
// again with the production DATABASE_URL set (e.g. via `vercel env pull`)
// when you want admin access in production. There is no in-app way to grant
// admin access; this script is the only path, by design.

import "./loadEnv";

async function main() {
  const email = process.argv[2];
  const revoke = process.argv.includes("--revoke");

  if (!email) {
    console.error("Usage: npx tsx prisma/set-admin.ts <email> [--revoke]");
    process.exit(1);
  }

  const { prisma } = await import("../lib/prisma");
  const { normalizeEmail } = await import("../lib/auth");

  const user = await prisma.user.update({
    where: { email: normalizeEmail(email) },
    data: { isAdmin: !revoke },
  });

  console.log(`${revoke ? "Revoked" : "Granted"} admin access for ${user.email}.`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
