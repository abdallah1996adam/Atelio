import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

const FOOTER_LINKS = [
  { href: "/chat", label: "New build" },
  { href: "/projects", label: "Projects" },
  { href: "/#features", label: "Features" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#pricing", label: "Pricing" },
];

export function Footer() {
  return (
    <footer className="relative border-t border-white/6 bg-[#07070a]">
      <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-14 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xs">
          <Link href="/" className="inline-flex items-center">
            <Logo size={28} />
          </Link>
          <p className="mt-4 text-[13px] leading-relaxed text-white/35">
            The studio for prompt-to-product apps. Describe it, see it, edit it,
            ship it.
          </p>
          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-white/8 bg-white/[0.03] px-2.5 py-1 text-[11px] text-white/40">
            <Sparkles className="h-3 w-3 text-sky-300/70" />
            Powered by AI
          </span>
        </div>

        <nav className="flex flex-wrap gap-x-10 gap-y-3 text-[13px]">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-white/40 transition-colors hover:text-white/85"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="border-t border-white/6">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-5 text-[11px] text-white/25 sm:flex-row sm:px-6">
          <p>© Atelio. All rights reserved.</p>
          <p>Built for people who ship.</p>
        </div>
      </div>
    </footer>
  );
}
