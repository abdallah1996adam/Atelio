import { FEATURES } from "@/lib/data";
import { SectionHeading, SectionLabel } from "@/components/reusables";

export function FeaturesSection() {
  return (
    <section id="features" className="relative px-4 pb-28">
      <div className="mx-auto mb-14 max-w-5xl text-center">
        <SectionLabel>Everything you need</SectionLabel>
        <SectionHeading gray="From prompt" blue="to production." />
      </div>

      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-px overflow-hidden rounded-2xl border border-white/8 bg-white/6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, label, desc }) => (
          <div
            key={label}
            className="group relative bg-[#07070a] p-7 transition-colors hover:bg-[#0c0d13]"
          >
            {/* hover accent hairline */}
            <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/40 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

            <div className="mb-5 flex h-9 w-9 items-center justify-center rounded-xl border border-white/8 bg-white/[0.04] transition-colors group-hover:border-sky-300/30 group-hover:bg-sky-400/10">
              <Icon className="h-4 w-4 text-white/55 transition-colors group-hover:text-sky-300" />
            </div>

            <p className="mb-2 text-sm font-semibold text-white/90">{label}</p>
            <p className="text-[13px] leading-relaxed text-white/40">{desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
