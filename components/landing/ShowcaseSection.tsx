import { ArrowRight, Sparkles, Zap } from "lucide-react";

const KANBAN_COLUMNS = [
  { name: "Todo", cards: 3 },
  { name: "In Progress", cards: 2 },
  { name: "Done", cards: 1 },
];

export function ShowcaseSection() {
  return (
    <section id="showcase" className="relative px-4 pb-28">
      <div className="pointer-events-none absolute inset-x-8 top-10 h-64 rounded-full bg-sky-500/10 blur-[100px]" />

      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-2xl border border-white/8 bg-[#0b0c11] shadow-[0_40px_120px_-30px_rgba(59,130,246,0.35)]">
        {/* window chrome */}
        <div className="flex items-center gap-3 border-b border-white/6 bg-white/[0.02] px-4 py-3">
          <div className="flex gap-1.5">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-3 w-3 rounded-full bg-white/10" />
            ))}
          </div>

          <div className="mx-auto flex h-6 w-64 items-center justify-center rounded-md border border-white/6 bg-white/[0.03] px-3">
            <span className="text-[11px] text-white/30">
              atelio.app/workspace
            </span>
          </div>
        </div>

        <div className="flex h-[420px]">
          {/* chat column */}
          <div className="flex w-80 shrink-0 flex-col border-r border-white/6 bg-[#0a0b0f]">
            <div className="flex h-11 items-center gap-2 border-b border-white/6 px-4">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              <span className="text-[12px] font-medium text-white/70">
                Kanban Board
              </span>
            </div>

            <div className="flex-1 space-y-4 px-4 py-4">
              <div className="flex justify-end">
                <div className="max-w-[220px] rounded-2xl rounded-br-md border border-white/10 bg-white/8 px-3.5 py-2.5">
                  <p className="text-[12px] leading-relaxed text-white/80">
                    Build a kanban board with 3 columns and drag-and-drop
                  </p>
                </div>
              </div>

              <div className="flex gap-2.5">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5">
                  <Zap className="h-3 w-3 fill-sky-300 text-sky-300" />
                </div>
                <div className="rounded-2xl rounded-tl-md border border-white/8 bg-white/[0.04] px-3.5 py-2.5">
                  <p className="text-[12px] leading-relaxed text-white/55">
                    I will build a Kanban board with Todo, In Progress and Done
                    columns, using{" "}
                    <code className="rounded bg-white/10 px-1 py-0.5 text-sky-300/80">
                      @dnd-kit/core
                    </code>{" "}
                    for smooth drag-and-drop…
                  </p>
                </div>
              </div>

              <div className="flex gap-2.5">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5">
                  <Zap className="h-3 w-3 fill-sky-300 text-sky-300" />
                </div>
                <div className="flex items-center gap-1 rounded-2xl rounded-tl-md border border-white/8 bg-white/[0.04] px-3.5 py-3">
                  {[0, 0.15, 0.3].map((delay) => (
                    <span
                      key={delay}
                      className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-300/60"
                      style={{ animationDelay: `${delay}s` }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-white/6 p-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2">
                <span className="flex-1 text-[12px] text-white/25">
                  Ask AI to modify…
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-white/25" />
              </div>
            </div>
          </div>

          {/* preview column */}
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-11 items-center gap-1 border-b border-white/6 px-3">
              <span className="rounded-md bg-white/8 px-2.5 py-1 text-[12px] text-white/85">
                Preview
              </span>
              <span className="px-2.5 py-1 text-[12px] text-white/30">
                Split
              </span>
              <span className="px-2.5 py-1 text-[12px] text-white/30">
                Code
              </span>

              <span className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-sky-400/20 bg-sky-400/10 px-2 py-1 text-[11px] text-sky-100/80">
                <Sparkles className="h-3 w-3" />
                Live
              </span>
            </div>

            <div className="flex flex-1 gap-4 overflow-hidden bg-[#0c0d12] p-5">
              {KANBAN_COLUMNS.map((column, columnIndex) => (
                <div key={column.name} className="flex w-1/3 flex-col gap-2">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] tracking-wider text-white/40 uppercase">
                      {column.name}
                    </span>
                    <span className="rounded-full bg-white/8 px-1.5 py-0.5 text-[10px] text-white/35">
                      {column.cards}
                    </span>
                  </div>

                  {Array.from({ length: column.cards }).map((_, cardIndex) => (
                    <div
                      key={cardIndex}
                      className="rounded-xl border border-white/8 bg-white/[0.03] p-3"
                    >
                      <div
                        className="mb-2 h-2 rounded-full bg-white/15"
                        style={{
                          width: `${58 + ((cardIndex + columnIndex) % 3) * 14}%`,
                        }}
                      />
                      <div className="h-1.5 w-3/4 rounded-full bg-white/8" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
