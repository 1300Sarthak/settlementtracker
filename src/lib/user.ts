import { prisma } from "@/lib/db";

// MVP auth model: a single implicit local user. Every per-user route scopes by this
// user's id, so swapping in real auth later (NextAuth/Clerk) only means changing this
// resolver — no schema or query changes.
export const LOCAL_USER_EMAIL = "local@settlementfinder.app";

export async function getCurrentUser() {
  return prisma.user.upsert({
    where: { email: LOCAL_USER_EMAIL },
    update: {},
    create: { email: LOCAL_USER_EMAIL, privacySettings: { localOnly: true } },
  });
}
