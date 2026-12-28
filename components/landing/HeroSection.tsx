import {
  Sparkles,
  ArrowRight,
  Image as ImageIcon,
  Code2,
  Eye,
} from "lucide-react";
import { BlueTitle, GrayTitle } from "@/components/reusables";
import { PromptComposer } from "@/components/PromptComposer";

const HIGHLIGHTS = [
  { icon: ImageIcon, label: "Screenshot → code" },
  { icon: Code2, label: "Editable live source" },
  { icon: Eye, label: "Instant preview" },
];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden px-4 pt-36 pb-20 sm:pt-40">
      {/* soft azure light behind the headline */}
      <div className="pointer-events-none absolute inset-x-0 -top-52 mx-auto h-[42rem] max-w-4xl bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.16),rgba(56,189,248,0.05)_45%,transparent_70%)]" />

      <div className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
        <span className="atelio-glass mb-8 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-white/60">
          <Sparkles className="h-3 w-3 text-sky-300" />
          Powered by AI
        </span>

        <h1 className="font-serif text-[clamp(2.6rem,6.4vw,4.6rem)] leading-[1.02] tracking-[-0.02em] text-balance">
          <GrayTitle>Shape your next app</GrayTitle>
          <br />
          <BlueTitle>from a single prompt.</BlueTitle>
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-[15px] leading-relaxed text-balance text-white/45">
          Describe what you want to build — or attach a screenshot. Atelio
          writes the code, picks the packages and renders a live preview you can
          edit right inside your browser.
        </p>

        <div className="mt-11 w-full max-w-2xl text-left">
          <PromptComposer />
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] text-white/30">
          {HIGHLIGHTS.map(({ icon: Icon, label }) => (
            <span key={label} className="inline-flex items-center gap-1.5">
              <Icon className="h-3 w-3 text-sky-300/60" />
              {label}
            </span>
          ))}
        </div>

        <p className="mt-8 text-[11px] text-white/25">
          No credit card required · 10 free generations on sign up
        </p>

        <a
          href="#showcase"
          className="group mt-12 inline-flex items-center gap-1.5 text-xs font-medium text-white/35 transition-colors hover:text-white/70"
        >
          See it in action
          <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </a>
      </div>
    </section>
  );
}
