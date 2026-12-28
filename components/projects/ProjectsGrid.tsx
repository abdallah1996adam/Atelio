"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ProjectCard } from "@/components/ProjectCard";
import type { ProjectSummary } from "@/types/project";

interface ProjectsGridProps {
  projects: ProjectSummary[];
}

export function ProjectsGrid({ projects }: ProjectsGridProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return projects;
    return projects.filter((project) =>
      `${project.title ?? ""} ${project.firstPrompt ?? ""}`
        .toLowerCase()
        .includes(needle),
    );
  }, [projects, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/25" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search projects…"
            className="h-9 w-full rounded-xl border border-white/8 bg-white/[0.03] pr-3 pl-9 text-[13px] text-white/85 placeholder:text-white/25 focus:border-sky-300/30 focus:bg-white/[0.05] focus:outline-none"
          />
        </div>

        <p className="text-[12px] text-white/30">
          {filtered.length} project{filtered.length === 1 ? "" : "s"}
          {query.trim() ? ` matching “${query.trim()}”` : ""}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-20 text-center">
          <p className="text-sm text-white/50">
            No projects match that search.
          </p>
          <button
            onClick={() => setQuery("")}
            className="mt-3 cursor-pointer text-xs text-sky-300/80 hover:text-sky-200"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}
