"use server";

import { auth } from "@clerk/nextjs/server";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/prisma";
import type { WorkspaceUser, WorkspaceData, FileData } from "@/types/worksapce";

export type { WorkspaceUser, WorkspaceData } from "@/types/worksapce";

// ─── Get the current authenticated user ──────────────────────────────────────

export async function getWorkspaceUser(): Promise<WorkspaceUser> {
  await connection();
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

// ─── Persist manual edits made in the built-in code editor ───────────────────

export async function saveWorkspaceFiles(
  workspaceId: string,
  fileData: FileData,
): Promise<void> {
  const { userId: clerkId } = await auth();
  if (!clerkId) throw new Error("Unauthorized");

  const user = await db.orm.public.User.where({ clerkId }).select("id").first();
  if (!user) throw new Error("Unauthorized");

  const updated = await db.orm.public.Workspace.where({
    id: workspaceId,
    userId: user.id,
  })
    .select("id")
    .updateFirst({ fileData: fileData as never });

  if (!updated) throw new Error("Workspace not found");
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
