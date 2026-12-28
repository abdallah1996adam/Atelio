"use client";

import { useEffect, useState } from "react";
import { useAuth, SignInButton } from "@clerk/nextjs";
import { CheckoutButton } from "@clerk/nextjs/experimental";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  BlueTitle,
  GrayTitle,
  SectionHeading,
  SectionLabel,
} from "@/components/reusables";

type PricingPlan = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isDefault: boolean;
  isRecurring: boolean;
  monthlyAmount: number;
  currency: string;
  features: string[];
};

export function PricingSection() {
  const { isSignedIn, has } = useAuth();
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [pricingError, setPricingError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/pricing")
      .then(async (response) => {
        if (!response.ok) throw new Error("Pricing request failed");
        return response.json() as Promise<{ plans: PricingPlan[] }>;
      })
      .then(({ plans: fetched }) => {
        if (!cancelled) setPlans(fetched);
      })
      .catch(() => {
        if (!cancelled) setPricingError(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section id="pricing" className="relative px-4 pb-28">
      <div className="mx-auto mb-14 max-w-5xl text-center">
        <SectionLabel>Simple pricing</SectionLabel>
        <SectionHeading gray="Start free," blue="scale when ready." />
        <p className="mx-auto mt-4 max-w-sm text-[13px] text-white/35">
          No credit card required. Upgrade or downgrade anytime.
        </p>
      </div>

      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-3">
        {pricingError ? (
          <p className="col-span-full text-center text-sm text-white/40">
            Pricing plans are temporarily unavailable.
          </p>
        ) : plans.length === 0 ? (
          [0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-96 animate-pulse rounded-2xl border border-white/8 bg-white/[0.02]"
            />
          ))
        ) : (
          plans.map((plan) => {
            const featured = plan.slug.includes("starter");
            const isActive =
              isSignedIn &&
              (plan.isDefault
                ? !has?.({ plan: "starter" }) && !has?.({ plan: "pro" })
                : has?.({ plan: plan.slug.replace(/_user$/, "") }));

            return (
              <div
                key={plan.id}
                className={cn(
                  "relative flex flex-col rounded-2xl border p-7 transition-colors",
                  featured
                    ? "border-sky-400/30 bg-sky-400/[0.04]"
                    : "border-white/8 bg-white/[0.02] hover:border-white/14",
                )}
              >
                {featured && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="rounded-full border border-sky-400/25 bg-[#07070a] px-3 py-1 text-[11px] font-medium text-sky-300">
                      Most popular
                    </span>
                  </div>
                )}

                <p className="mb-1 text-sm font-semibold text-white/90">
                  {plan.name}
                </p>
                {plan.description && (
                  <p className="mb-6 text-xs leading-relaxed text-white/35">
                    {plan.description}
                  </p>
                )}

                <div className="mb-1 flex items-baseline gap-1">
                  <span className="font-serif text-4xl">
                    {plan.monthlyAmount === 0 ? (
                      <GrayTitle>${plan.monthlyAmount}</GrayTitle>
                    ) : (
                      <BlueTitle>${plan.monthlyAmount}</BlueTitle>
                    )}
                  </span>
                  {plan.monthlyAmount > 0 && (
                    <span className="text-sm text-white/30">/mo</span>
                  )}
                </div>

                <div className="mt-6 mb-8 space-y-3 border-t border-white/6 pt-6">
                  {plan.features.map((feature) => (
                    <div key={feature} className="flex items-center gap-2.5">
                      <Check className="h-3 w-3 shrink-0 text-sky-300/70" />
                      <span className="text-xs text-white/55">{feature}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-auto">
                  {isActive ? (
                    <Button
                      disabled
                      className="w-full cursor-not-allowed rounded-full border border-white/10 bg-transparent text-sm font-semibold text-white/60 opacity-50"
                      variant="ghost"
                    >
                      Current plan
                    </Button>
                  ) : plan.isDefault ? (
                    isSignedIn ? (
                      <Button
                        disabled
                        className="w-full cursor-not-allowed rounded-full border border-white/10 bg-transparent text-sm font-semibold text-white/60 opacity-50"
                        variant="ghost"
                      >
                        Default plan
                      </Button>
                    ) : (
                      <SignInButton mode="modal">
                        <Button
                          className="w-full rounded-full border border-white/10 bg-transparent text-sm font-semibold text-white/65 hover:bg-white/6 hover:text-white/90"
                          variant="ghost"
                        >
                          Get started free
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </SignInButton>
                    )
                  ) : isSignedIn ? (
                    <CheckoutButton
                      planId={plan.id}
                      planPeriod="month"
                      checkoutProps={{
                        appearance: {
                          elements: { drawerRoot: { zIndex: 2000 } },
                        },
                      }}
                    >
                      <Button
                        className={cn(
                          "w-full rounded-full text-sm font-semibold transition-all",
                          featured
                            ? "bg-white text-black hover:bg-white/90 active:scale-95"
                            : "border border-white/10 bg-transparent text-white/65 hover:bg-white/6 hover:text-white/90",
                        )}
                        variant="ghost"
                      >
                        Upgrade
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </CheckoutButton>
                  ) : (
                    <SignInButton mode="modal">
                      <Button
                        className={cn(
                          "w-full rounded-full text-sm font-semibold transition-all",
                          featured
                            ? "bg-white text-black hover:bg-white/90 active:scale-95"
                            : "border border-white/10 bg-transparent text-white/65 hover:bg-white/6 hover:text-white/90",
                        )}
                        variant="ghost"
                      >
                        Get started
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </SignInButton>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
