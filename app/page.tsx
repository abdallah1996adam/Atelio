import { HeroSection } from "@/components/landing/HeroSection";
import { ShowcaseSection } from "@/components/landing/ShowcaseSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { StepsSection } from "@/components/landing/StepsSection";
import { PricingSection } from "@/components/landing/PricingSection";
import { CtaSection } from "@/components/landing/CtaSection";
import { Footer } from "@/components/landing/Footer";

export default function LandingPage() {
  return (
    <div className="atelio-page atelio-canvas atelio-grid min-h-screen">
      <HeroSection />
      <ShowcaseSection />
      <FeaturesSection />
      <StepsSection />
      <PricingSection />
      <CtaSection />
      <Footer />
    </div>
  );
}
