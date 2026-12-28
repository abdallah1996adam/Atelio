import { Check } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

const POINTS = [
  "10 free generations the moment you sign up",
  "Screenshot or mockup in — working app out",
  "Edit the code and watch the preview update live",
];

interface AuthShellProps {
  heading: string;
  subheading: string;
  children: React.ReactNode;
}

export function AuthShell({ heading, subheading, children }: AuthShellProps) {
  return (
    <div className="w-full max-w-5xl overflow-hidden rounded-3xl border border-white/8 bg-[#0a0b10]/80 shadow-[0_40px_120px_-40px_rgba(59,130,246,0.35)] backdrop-blur-xl">
      <div className="grid grid-cols-1 lg:grid-cols-2">
        {/* brand panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-white/6 bg-gradient-to-br from-sky-500/[0.08] via-transparent to-blue-600/[0.06] p-10 lg:flex">
          <div className="atelio-drift pointer-events-none absolute -top-24 -left-16 h-72 w-72 rounded-full bg-sky-500/15 blur-[90px]" />

          <div className="relative">
            <Logo size={30} />
            <h2 className="mt-12 font-serif text-3xl leading-tight tracking-tight text-white/95">
              {heading}
            </h2>
            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-white/40">
              {subheading}
            </p>
          </div>

          <ul className="relative space-y-3">
            {POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-sky-400/15">
                  <Check className="h-2.5 w-2.5 text-sky-300" />
                </span>
                <span className="text-[13px] leading-relaxed text-white/50">
                  {point}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* form panel */}
        <div className="flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
      </div>
    </div>
  );
}
