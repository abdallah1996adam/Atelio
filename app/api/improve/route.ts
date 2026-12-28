import { auth } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";
import { db } from "@/lib/prisma";
import { CREDIT_COST_PER_GENERATION } from "@/lib/constants";
import type { FileData } from "@/types/worksapce";
import {
  generate,
  hasAvailableModel,
  LLMFatalError,
  LLMUnavailableError,
  UNAVAILABLE_MESSAGE,
} from "@/lib/generate";

// ─── SSE helper ───────────────────────────────────────────────────────────────

function sseEvent(type: string, payload: object): string {
  return `data: ${JSON.stringify({ type, ...payload })}\n\n`;
}

// ─── System prompt ────────────────────────────────────────────────────────────

function buildSystemPrompt(fileData: FileData): string {
  const fileContext = JSON.stringify(fileData.files);
  const dependencies = Object.keys(fileData.dependencies ?? {});

  return `You are an expert React developer improving an existing React application that runs in a live browser preview.

The app uses React (functional components), Tailwind CSS for styling, and runs in Sandpack.
Do NOT use TypeScript, CSS modules, or inline styles unless absolutely necessary.
Keep the project's dependencies unchanged. Only import files included in "files" or packages already available: react, react-dom, tailwindcss, lucide-react, recharts, react-router-dom, framer-motion, date-fns, zod, react-hook-form${dependencies.length > 0 ? `, ${dependencies.join(", ")}` : ""}.

Current project files:
${fileContext}

Rules:
1. Always respond with a valid JSON object — no markdown fences, no extra text.
2. The JSON must match this exact shape:
{
  "assistantMessage": "<1-3 sentences describing the improvements you made>",
  "files": {
    "/App.js": { "code": "<complete file content>" },
    "/components/Example.js": { "code": "<complete file content>" }
  }
}
3. Include ALL files of the app in "files" — both changed and unchanged files. Each file must contain its complete contents, never a partial snippet.
4. Keep all existing functionality unless the user asks to remove it.
5. The entry point must always be /App.js and must export a default component.`;
}

// ─── Route ────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  const { userId: clerkId } = await auth();
  if (!clerkId)
    return Response.json({ message: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { userId, workspaceId, userRequest, fileData } = body as {
    userId: string;
    workspaceId: string;
    userRequest: string;
    fileData: FileData;
  };

  if (!userRequest?.trim() || !fileData?.files) {
    return Response.json({ message: "Invalid request" }, { status: 400 });
  }

  // ── Auth + credit check ────────────────────────────────────────────────────

  const user = await db.orm.public.User.where({ id: userId, clerkId })
    .select("id", "credits", "plan")
    .first();

  if (!user)
    return Response.json({ message: "User not found" }, { status: 404 });

  // Pro-only gate
  if (user.plan !== "pro")
    return Response.json({ message: "Upgrade required" }, { status: 403 });

  if (user.credits < CREDIT_COST_PER_GENERATION)
    return Response.json({ message: "Insufficient credits" }, { status: 402 });

  // Fail fast when no provider is configured/enabled for the edit chain.
  if (!hasAvailableModel("edit")) {
    return Response.json({ message: UNAVAILABLE_MESSAGE }, { status: 503 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const enqueue = (chunk: string) =>
        controller.enqueue(encoder.encode(chunk));

      try {
        enqueue(sseEvent("status", { message: "Atelio Agent starting…" }));
        enqueue(sseEvent("thinking", { text: "Improving your app…" }));

        const result = await generate({
          system: buildSystemPrompt(fileData),
          messages: [{ role: "user", content: userRequest }],
          chain: "edit",
          signal: request.signal,
          onStatus(message) {
            enqueue(sseEvent("status", { message }));
          },
        });

        const { app, model } = result;
        // Merge returned files over the current app so an edit keeps any
        // unchanged files even if a model only returns the ones it touched.
        const newFileData: FileData = {
          files: { ...fileData.files, ...app.files },
          dependencies: fileData.dependencies,
          title: fileData.title,
        };

        const creditsRemaining = await db.transaction(async (tx) => {
          const updatedWorkspace = await tx.orm.public.Workspace.where({
            id: workspaceId,
            userId,
          })
            .select("id")
            .updateFirst({ fileData: newFileData as never });

          if (!updatedWorkspace) {
            throw new Error("Workspace not found");
          }

          const updatedUser = await tx.orm.public.User.where({
            id: userId,
          })
            .select("credits")
            .updateFirst((u, { fns }) => ({
              credits:
                fns.raw`${u.credits} - ${CREDIT_COST_PER_GENERATION}`.returns(
                  "pg/int4@1",
                ),
            }));

          return (
            updatedUser?.credits ?? user.credits - CREDIT_COST_PER_GENERATION
          );
        });

        enqueue(
          sseEvent("done", {
            fileData: newFileData,
            summary: app.assistantMessage,
            creditsRemaining,
            model,
          }),
        );
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("[improve] error:", err);
        const message =
          err instanceof LLMUnavailableError
            ? err.message
            : err instanceof LLMFatalError
              ? err.userMessage
              : "Something went wrong while improving your app. Please try again.";
        enqueue(sseEvent("error", { message }));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export const maxDuration = 300; // for vercel - 300s on Fluid
