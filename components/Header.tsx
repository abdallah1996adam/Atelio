import Link from "next/link";
import { UserButton, SignInButton, Show } from "@clerk/nextjs";
import { Zap, ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PricingModal } from "./PricingModal";
import { Logo } from "./brand/Logo";
import { NavLinks } from "./brand/NavLinks";
import { checkUser } from "@/lib/chesckUser";
import { PLANS } from "@/lib/constants";
import type { Plan } from "@/types/plans";

export default async function Header() {
  const user = await checkUser();
  const userPlan: Plan =
    user?.plan === "starter" || user?.plan === "pro" ? user.plan : "free";

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-white/6 bg-[#07070a]/75 backdrop-blur-xl">
      <nav className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Logo + primary nav */}
        <div className="flex min-w-0 items-center gap-6">
          <Link
            href="/"
            className="flex shrink-0 items-center transition-opacity hover:opacity-85"
            aria-label="Atelio home"
          >
            <Logo size={30} />
          </Link>
          <NavLinks />
        </div>

        {/* Right side */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Show when="signed-in">
            {user && (
              <PricingModal>
                <span className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/8 bg-white/[0.04] px-3 text-xs text-white/60 transition-colors hover:border-white/15 hover:text-white/85">
                  <Zap className="h-3 w-3 fill-white/60" />
                  {user.credits}
                  <span className="text-white/30">
                    / {PLANS[userPlan]?.credits}
                  </span>
                </span>
              </PricingModal>
            )}

            <Link
              href="/chat"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-400/10 px-3 text-[13px] font-medium text-sky-100/90 transition-colors hover:border-sky-300/40 hover:bg-sky-400/15"
            >
              <Plus className="h-3.5 w-3.5" />
              New build
            </Link>

            <UserButton
              appearance={{
                elements: {
                  avatarBox: "h-8 w-8 ring-1 ring-white/10",
                },
              }}
            />
          </Show>

          <Show when="signed-out">
            <SignInButton mode="modal">
              <Button
                variant="ghost"
                size="sm"
                className="text-[13px] font-medium text-white/55 hover:bg-transparent hover:text-white/90"
              >
                Sign in
              </Button>
            </SignInButton>

            <SignInButton mode="modal">
              <Button
                size="sm"
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-black hover:bg-white/90 active:scale-95"
              >
                Get Started
                <ArrowRight className="h-3 w-3 opacity-60" />
              </Button>
            </SignInButton>
          </Show>
        </div>
      </nav>
    </header>
  );
}
