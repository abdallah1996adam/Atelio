import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, Sparkles } from "lucide-react";
import { getUserProjects } from "@/actions/projects";
import { ProjectsGrid } from "@/components/projects/ProjectsGrid";

function EmptyState() {
  return (
    <div className="rounded-3xl border border-dashed border-white/10 bg-white/[0.015] px-6 py-24 text-center">
      <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
        <Sparkles className="h-5 w-5 text-sky-300/70" />
      </div>
      <p className="mb-1.5 text-sm font-medium text-white/70">
        No projects yet
      </p>
      <p className="mx-auto mb-6 max-w-xs text-[13px] leading-relaxed text-white/35">
        Describe an app and Atelio will write the code, render a live preview
        and keep every version here.
      </p>
      <Link
        href="/chat"
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-black transition-opacity hover:opacity-90"
      >
        <Plus className="h-3.5 w-3.5" />
        Start your first build
      </Link>
    </div>
  );
}

export default async function ProjectsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/");

  const projects = await getUserProjects();

  return (
    <main className="atelio-canvas atelio-grid min-h-screen px-4 py-12">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-[0.18em] text-sky-300/70 uppercase">
              Workspace
            </p>
            <h1 className="font-serif text-4xl leading-none tracking-tight text-white sm:text-5xl">
              Projects
            </h1>
            <p className="mt-3 text-[13px] text-white/35">
              Every app you have generated, ready to reopen or refine.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/chat"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-black transition-all hover:bg-white/90 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              New project
            </Link>
          </div>
        </div>

        {projects.length === 0 ? (
          <EmptyState />
        ) : (
          <ProjectsGrid projects={projects} />
        )}
      </div>
    </main>
  );
}
