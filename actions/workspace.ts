"use server";

import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/prisma";
import type { WorkspaceUser, WorkspaceData } from "@/types/worksapce";

export type { WorkspaceUser, WorkspaceData } from "@/types/worksapce";

// ─── Get the current authenticated user ──────────────────────────────────────

export async function getWorkspaceUser(): Promise<WorkspaceUser> {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect("/");

  const user = await db.orm.public.User.where({ clerkId })
    .select("id", "credits", "plan")
    .first();

  if (!user) redirect("/");

  return user;
}

// ─── Get a workspace by id (must belong to the current user) ─────────────────

export async function getWorkspaceById(
  workspaceId: string,
  userId: string,
): Promise<WorkspaceData> {
  const workspace = await db.orm.public.Workspace.where({
    id: workspaceId,
    userId,
  })
    .select("id", "title", "messages", "fileData")
    .first();

  if (!workspace) redirect("/");

  return workspace;
}

// ─── Export a workspace by id (must belong to the current user) ──────────────

export async function exportWorkspace(
  workspaceId: string,
  userId: string,
): Promise<WorkspaceData | null> {
  const workspace = await db.orm.public.Workspace.where({
    id: workspaceId,
    userId,
  })
    .select("id", "title", "messages", "fileData")
    .first();

  return workspace;
}
