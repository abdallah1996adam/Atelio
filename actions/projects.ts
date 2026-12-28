"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/prisma";
import type { ProjectSummary } from "@/types/project";

export type { ProjectSummary } from "@/types/project";

// ─── Get all workspaces for the current user ──────────────────────────────────

export async function getUserProjects(): Promise<ProjectSummary[]> {
  // Prisma's runtime uses crypto.randomUUID() per query, which Next.js
  // rejects during prerender. Opt into per-request rendering.
  await connection();
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect("/");

  const user = await db.orm.public.User.where({ clerkId })
    .select("id")
    .first();
  if (!user) redirect("/");

  const workspaces = await db.orm.public.Workspace.where({ userId: user.id })
    .select("id", "title", "createdAt", "updatedAt", "messages")
    .orderBy((w) => w.updatedAt.desc())
    .all();

  return workspaces.map((w) => {
    const msgs = Array.isArray(w.messages) ? w.messages : [];
    const firstUserMsg = msgs.find(
      (m): m is { role: string; content: string } =>
        typeof m === "object" &&
        m !== null &&
        (m as Record<string, unknown>).role === "user",
    );

    return {
      id: w.id,
      title: w.title,
      firstPrompt: firstUserMsg?.content?.slice(0, 120) ?? null, // ← new
      createdAt: w.createdAt,
      updatedAt: w.updatedAt,
      messageCount: Array.isArray(w.messages) ? w.messages.length : 0,
    };
  });
}

// ─── Delete a workspace ───────────────────────────────────────────────────────

export async function deleteProject(workspaceId: string): Promise<void> {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect("/");

  const user = await db.orm.public.User.where({ clerkId })
    .select("id")
    .first();
  if (!user) redirect("/");

  await db.orm.public.Workspace.where({
    id: workspaceId,
    userId: user.id,
  }).deleteAndCount();

  revalidatePath("/projects");
}
