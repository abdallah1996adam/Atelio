import { auth, currentUser } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { db } from "./prisma";
import { PLANS } from "./constants";
import type { Plan } from "@/types/plans";

export const checkUser = async () => {
  // Prisma's runtime generates a random activity id on each query, which
  // Next.js rejects during prerender. Opt into per-request rendering.
  await connection();

  // auth() reads the session locally; currentUser() makes an extra Clerk API
  // call, so only fetch the full profile when creating a brand-new user.
  const { userId: clerkId, has } = await auth();
  if (!clerkId) return null;

  const currentPlan: Plan = has({ plan: "pro" })
    ? "pro"
    : has({ plan: "starter" })
      ? "starter"
      : "free";

  try {
    const existing = await db.orm.public.User.where({
      clerkId,
    }).first();

    if (existing) {
      if (existing.plan !== currentPlan) {
        // Only top up credits on upgrade (positive delta), not on downgrade
        const existingPlanCredits = PLANS[existing.plan as Plan]?.credits ?? 0;
        const newPlanCredits = PLANS[currentPlan].credits;
        const creditDelta = newPlanCredits - existingPlanCredits;

        // Use updateAndCount with the old plan in the where clause to prevent
        // race conditions from double-crediting on concurrent requests
        await db.orm.public.User.where({
          clerkId,
          plan: existing.plan,
        }).updateAndCount({
          plan: currentPlan,
          credits:
            creditDelta > 0 ? existing.credits + creditDelta : existing.credits,
        });

        // Re-fetch and return the updated record
        return await db.orm.public.User.where({ clerkId }).first();
      }

      return existing;
    }

    // New user — fetch the Clerk profile once and create with free plan credits
    const user = await currentUser();
    if (!user) return null;

    return await db.orm.public.User.create({
      clerkId,
      name: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim(),
      email: user.emailAddresses[0].emailAddress,
      imageUrl: user.imageUrl ?? "",
      credits: PLANS.free.credits,
      plan: "free",
    });
  } catch (error) {
    console.error("checkUser error:", error);
    return null;
  }
};
