"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  signedInOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/projects", label: "Projects", signedInOnly: true },
  { href: "/#features", label: "Features" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#pricing", label: "Pricing" },
];

export function NavLinks() {
  const pathname = usePathname();
  const { isSignedIn } = useAuth();

  // Signed-in users only need their workspace link; the marketing sections
  // stay on the landing page for signed-out visitors.
  const visibleItems = isSignedIn
    ? NAV_ITEMS.filter((item) => item.signedInOnly)
    : NAV_ITEMS.filter((item) => !item.signedInOnly);

  return (
    <div className="hidden items-center gap-1 md:flex">
      {visibleItems.map((item) => {
        const isActive = item.href.startsWith("/#")
          ? false
          : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
              isActive
                ? "bg-white/8 text-white/90"
                : "text-white/45 hover:bg-white/5 hover:text-white/85",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
