"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ArrowUpRight, MessageSquare, Trash2 } from "lucide-react";
import { ProjectSummary } from "@/actions/projects";
import { DeleteProjectModal } from "./DeleteProjectModal";
import { RemoteImage } from "./RemoteImage";

interface ProjectCardProps {
  project: ProjectSummary;
}

// Muted washes so each card feels like a distinct app thumbnail while staying
// inside the dark studio palette.
const THUMBNAIL_WASHES = [
  "from-sky-500/25 via-blue-500/10 to-transparent",
  "from-cyan-400/20 via-sky-500/10 to-transparent",
  "from-emerald-400/20 via-teal-500/10 to-transparent",
  "from-amber-400/20 via-orange-500/10 to-transparent",
  "from-rose-400/20 via-pink-500/10 to-transparent",
  "from-indigo-400/20 via-sky-500/10 to-transparent",
];

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index++) {
    hash = (hash * 31 + value.charCodeAt(index)) % 100000;
  }
  return hash;
}

function getInitials(title: string): string {
  const words = title.trim().split(/\s+/).slice(0, 2);
  return words.map((word) => word[0]?.toUpperCase() ?? "").join("") || "A";
}

// Deterministic photo per project so every card has a recognizable cover while
// the gradient/initials stay underneath as an offline fallback.
function getProjectPhotoUrl(id: string): string {
  return `https://picsum.photos/seed/${encodeURIComponent(id)}/640/360`;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const title = project.title ?? "Untitled project";
  const timeAgo = formatDistanceToNow(new Date(project.updatedAt), {
    addSuffix: true,
  });
  const messages = Math.floor(project.messageCount / 2);
  const wash =
    THUMBNAIL_WASHES[hashString(project.id) % THUMBNAIL_WASHES.length];

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-[#0b0c11] transition-all duration-200 hover:border-white/16 hover:shadow-[0_18px_50px_-20px_rgba(59,130,246,0.4)]">
      <Link
        href={`/workspace?id=${project.id}`}
        className="absolute inset-0 z-10 rounded-2xl"
        aria-label={`Open ${title}`}
      />

      {/* thumbnail */}
      <div className="relative h-28 overflow-hidden border-b border-white/6 bg-[#0e1016]">
        <div
          className={`absolute inset-0 bg-gradient-to-br ${wash} opacity-80`}
        />
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />

        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-serif text-2xl tracking-tight text-white/70">
            {getInitials(title)}
          </span>
        </div>

        {!photoFailed && (
          <RemoteImage
            src={getProjectPhotoUrl(project.id)}
            alt={`${title} preview`}
            loading="lazy"
            onError={() => setPhotoFailed(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b0c11]/85 via-[#0b0c11]/10 to-transparent" />

        <span className="absolute right-2.5 bottom-2.5 inline-flex h-6 items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2 text-[10px] text-white/50 backdrop-blur">
          <MessageSquare className="h-2.5 w-2.5" />
          {messages}
        </span>
      </div>

      {/* body */}
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-1 text-sm font-medium text-white/90">
            {title}
          </p>
          <DeleteProjectModal project={project}>
            <span className="relative z-20 inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-white/25 opacity-0 transition-all group-hover:opacity-100 hover:bg-white/8 hover:text-red-300">
              <Trash2 className="h-3.5 w-3.5" />
            </span>
          </DeleteProjectModal>
        </div>

        {project.firstPrompt ? (
          <p className="line-clamp-2 text-[12px] leading-relaxed text-white/35">
            {project.firstPrompt}
          </p>
        ) : (
          <p className="text-[12px] text-white/20">No prompt recorded</p>
        )}

        <div className="mt-auto flex items-center justify-between pt-3 text-[11px] text-white/25">
          <span>Updated {timeAgo}</span>
          <span className="inline-flex items-center gap-1 text-sky-300/0 transition-colors group-hover:text-sky-300/70">
            Open
            <ArrowUpRight className="h-3 w-3" />
          </span>
        </div>
      </div>
    </div>
  );
}
