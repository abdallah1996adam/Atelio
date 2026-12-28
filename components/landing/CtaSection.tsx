import { ChevronRight } from "lucide-react";
import { SignInButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { HoleBackground } from "@/components/animate-ui/backgrounds/hole";
import { SectionHeading } from "@/components/reusables";

export function CtaSection() {
  return (
    <section className="relative mx-auto mb-24 max-w-5xl overflow-hidden rounded-3xl border border-white/8 px-6 py-24 text-center sm:px-10">
      <HoleBackground
        strokeColor="rgba(255,255,255,0.05)"
        numberOfLines={36}
        numberOfDiscs={36}
        particleRGBColor={[125, 211, 252]}
        className="absolute inset-0 h-full w-full"
        style={{
          maskImage:
            "linear-gradient(to top, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.35) 50%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to top, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.35) 50%, transparent 100%)",
        }}
      />

      <div className="relative">
        <SectionHeading gray="Start building," blue="for free." />

        <p className="mx-auto mb-8 max-w-md text-sm leading-relaxed text-white/40">
          Get 10 free generations on sign up. No credit card required.
          <br />
          Upgrade whenever you are ready.
        </p>

        <SignInButton mode="modal">
          <Button
            size="lg"
            className="h-11 rounded-full bg-white px-8 text-sm font-semibold text-black hover:bg-white/90"
          >
            Get started free
            <ChevronRight className="h-4 w-4" />
          </Button>
        </SignInButton>
      </div>
    </section>
  );
}
