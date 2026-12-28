import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Sparkles } from "lucide-react";
import { PromptComposer } from "@/components/PromptComposer";

export const metadata = {
  title: "New build · Atelio",
};

/**
 * Post-sign-in composer.
 *
 * Deliberately shows only the prompt section — no marketing sections — so a
 * freshly signed-in user can start building immediately. Access is limited to
 * signed-in users (enforced in proxy.ts and re-checked here on the server).
 */
export default async function ChatPage() {
  await connection();
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  return (
    <main className="atelio-canvas atelio-grid relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center overflow-hidden px-4 py-16">
      <div className="atelio-drift pointer-events-none absolute top-24 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-sky-500/10 blur-[110px]" />

      <div className="relative z-10 w-full max-w-2xl text-center">
        <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium tracking-wide text-white/55 backdrop-blur">
          <Sparkles className="h-3 w-3 text-sky-300" />
          Powered by AI
        </span>

        <h1 className="font-serif text-4xl leading-tight tracking-tight text-balance sm:text-5xl">
          <span className="text-white/95">What should we</span>{" "}
          <span className="atelio-text-gradient">build today?</span>
        </h1>

        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/40">
          Describe your app, attach a screenshot or mockup, and Atelio writes
          the code with a live preview.
        </p>

        <div className="mt-10 text-left">
          <PromptComposer autoFocus />
        </div>

        <p className="mt-10 text-xs text-white/25">
          No credit card required · 10 free generations on sign up
        </p>
      </div>
    </main>
  );
}
