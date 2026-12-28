import { STEPS } from "@/lib/data";
import { SectionHeading, SectionLabel } from "@/components/reusables";

export function StepsSection() {
  return (
    <section id="how-it-works" className="relative px-4 pb-28">
      <div className="mx-auto mb-14 max-w-3xl text-center">
        <SectionLabel>How it works</SectionLabel>
        <SectionHeading gray="Four steps" blue="to a working app." />
      </div>

      <div className="mx-auto max-w-3xl">
        {STEPS.map((step, index) => (
          <div key={step.number} className="flex gap-6">
            <div className="flex flex-col items-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]">
                <span className="font-mono text-[11px] font-semibold text-sky-300/70">
                  {step.number}
                </span>
              </div>

              {index < STEPS.length - 1 && (
                <div className="mt-2 h-full w-px bg-gradient-to-b from-white/10 to-transparent" />
              )}
            </div>

            <div className="pt-1.5 pb-10">
              <p className="mb-1.5 text-sm font-semibold text-white/90 sm:text-base">
                {step.label}
              </p>
              <p className="text-[13px] leading-relaxed text-white/40">
                {step.desc}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
