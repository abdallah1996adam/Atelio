import { clerkClient } from "@clerk/nextjs/server";
import { connection, NextResponse } from "next/server";

export async function GET() {
  // Let Next.js's prerender bail-out propagate instead of catching it below.
  await connection();

  try {
    const client = await clerkClient();
    const result = await client.billing.getPlanList({
      payerType: "user",
      limit: 100,
    });

    const plans = result.data
      .filter((plan) => plan.publiclyVisible)
      .map((plan) => ({
        id: plan.id,
        name: plan.name,
        slug: plan.slug,
        description: plan.description,
        isDefault: plan.isDefault,
        isRecurring: plan.isRecurring,
        monthlyAmount: plan.fee ? plan.fee.amount / 100 : 0,
        currency: plan.fee?.currency ?? "USD",
        features: plan.features.map((feature) => feature.name),
      }));

    return NextResponse.json({ plans });
  } catch (error) {
    console.error("Failed to fetch Clerk pricing plans:", error);
    return NextResponse.json(
      { error: "Unable to load pricing plans" },
      { status: 502 },
    );
  }
}
