import { auth } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";
import { db } from "@/lib/prisma";
import { CREDIT_COST_PER_GENERATION } from "@/lib/constants";
import type { Message, FileData } from "@/types/worksapce";
import { aj } from "@/lib/arcjet";
import { imageUrlToData } from "@/lib/gemini-image";
import {
  generate,
  hasAvailableModel,
  LLMFatalError,
  LLMUnavailableError,
  UNAVAILABLE_MESSAGE,
  type ChainName,
  type GenerateMessage,
} from "@/lib/generate";

// ─── SSE helper ───────────────────────────────────────────────────────────────

function sseEvent(type: string, payload: unknown): string {
  return `data: ${JSON.stringify({ type, ...(payload as object) })}\n\n`;
}

// ─── Extract short label from a Gemini thought chunk ─────────────────────────
// Gemini thoughts often start with a bold heading like **Verify Config**
// We extract that. If no bold heading, take the first sentence only.

function extractThoughtLabel(text: string): string | null {
  // Try to grab **bold heading** at the start
  const boldMatch = text.match(/\*\*([^*]{4,60})\*\*/);
  if (boldMatch) return boldMatch[1].trim();

  // Fall back to first sentence (up to first . or \n), capped at 60 chars
  const sentence = text.split(/[.\n]/)[0].trim();
  if (sentence.length >= 8 && sentence.length <= 80) return sentence;

  return null;
}

// ─── npm validation ───────────────────────────────────────────────────────────
// Packages already bundled by Sandpack never need a registry round-trip.
// Everything else is cached per process so repeat checks are instant.

const KNOWN_PACKAGES = new Set([
  "react-is",
  "react-router-dom",
  "lucide-react",
  "recharts",
  "date-fns",
  "framer-motion",
  "react-hook-form",
  "@hookform/resolvers",
  "zod",
  "@radix-ui/react-dialog",
  "@radix-ui/react-dropdown-menu",
  "@radix-ui/react-tabs",
  "@radix-ui/react-tooltip",
  "@radix-ui/react-accordion",
  "@radix-ui/react-select",
  "axios",
  "clsx",
  "class-variance-authority",
  "tailwind-merge",
]);

const npmCache = new Map<string, { valid: boolean; expiresAt: number }>();
const NPM_CACHE_TTL_MS = 60 * 60 * 1000;

async function validateDependencies(
  deps: Record<string, string>,
): Promise<Record<string, string>> {
  const valid: Record<string, string> = {};
  const now = Date.now();
  const toCheck: Array<[string, string]> = [];

  if (npmCache.size > 500) {
    for (const [pkg, entry] of npmCache) {
      if (entry.expiresAt <= now) npmCache.delete(pkg);
    }
  }

  for (const [pkg, version] of Object.entries(deps)) {
    if (KNOWN_PACKAGES.has(pkg)) {
      valid[pkg] = version;
      continue;
    }

    const cached = npmCache.get(pkg);
    if (cached && cached.expiresAt > now) {
      if (cached.valid) valid[pkg] = version;
      continue;
    }

    toCheck.push([pkg, version]);
  }

  await Promise.all(
    toCheck.map(async ([pkg, version]) => {
      let isValid = false;
      try {
        const res = await fetch(`https://registry.npmjs.org/${pkg}/latest`, {
          signal: AbortSignal.timeout(800),
        });
        isValid = res.ok;
      } catch {
        // silently skip hallucinated packages
      }
      npmCache.set(pkg, {
        valid: isValid,
        expiresAt: Date.now() + NPM_CACHE_TTL_MS,
      });
      if (isValid) valid[pkg] = version;
    }),
  );

  return valid;
}

// ─── History trimming ─────────────────────────────────────────────────────────

function trimHistory(messages: Message[]): Message[] {
  if (messages.length <= 7) return messages;
  return [messages[0], ...messages.slice(-6)];
}

// ─── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an expert React developer. Your job is to generate complete, working React applications based on user prompts.

RULES:
1. Always respond with a valid JSON object — no markdown fences, no extra text.
2. The JSON must match this exact shape:
{
  "assistantMessage": "<brief explanation of what you built/changed>",
  "title": "<short 2-4 word title for the app, e.g. 'Todo List App'>",
  "files": {
    "/App.js": { "code": "<full file content>" },
    "/components/SomeComponent.js": { "code": "<full file content>" }
  },
  "dependencies": {
    "some-package": "latest"
  }
}
3. Use React (functional components + hooks). Do NOT use TypeScript in generated files.
4. Use Tailwind CSS for all styling. Do not use CSS modules or inline styles unless absolutely necessary.
5. The entry point must always be /App.js and must export a default component.
6. All imports must reference files you include in "files" or packages in "dependencies".
7. Do not include react, react-dom, or tailwindcss in "dependencies" — they are always available.
8. When modifying existing code, include ALL files (both changed and unchanged) in "files".
9. Keep code concise and production-quality: prefer 1–4 focused files, avoid comments and boilerplate, and keep "assistantMessage" to 1–2 sentences.
10. If the user attaches an image, treat it as a design reference: reproduce its layout, component structure, colors, typography and spacing as closely as possible while fulfilling the text request.`;

// ─── Message builder ──────────────────────────────────────────────────────────
// The most recent user message may carry a screenshot / mockup. We download it
// and send the actual image bytes so vision models can *see* the design.

const IMAGE_REFERENCE_INSTRUCTION =
  "The image above is a design reference (screenshot or mockup). Recreate its layout, components, colors, typography and spacing as faithfully as you can, adapting the content to the rest of the request.";

function selectEditContext(fileData: FileData, prompt: string): FileData {
  // For small edits / error fixes, prefer sending only the file(s) named in
  // the prompt or error trace so token limits stay small.
  const matched = Object.keys(fileData.files).filter((path) => {
    const withoutLeadingSlash = path.replace(/^\//, "");
    return prompt.includes(path) || prompt.includes(withoutLeadingSlash);
  });
  if (matched.length === 0) return fileData;

  return {
    ...fileData,
    files: Object.fromEntries(
      matched.map((path) => [path, fileData.files[path]]),
    ),
  };
}

async function buildMessages(
  messages: Message[],
  fileData: FileData | null,
  mode: "generate" | "edit",
): Promise<GenerateMessage[]> {
  const trimmed = trimHistory(messages);
  const lastIndex = trimmed.length - 1;

  return Promise.all(
    trimmed.map(async (msg, idx): Promise<GenerateMessage> => {
      if (msg.role !== "user") {
        return { role: "assistant", content: msg.content };
      }

      const isLatest = idx === lastIndex;
      const images: NonNullable<GenerateMessage["images"]> = [];
      let text = msg.content;

      if (msg.imageUrl) {
        const imageData = isLatest ? await imageUrlToData(msg.imageUrl) : null;

        if (imageData) {
          images.push(imageData);
          text = `${IMAGE_REFERENCE_INSTRUCTION}\n\n${text}`;
        } else {
          text = `[The user has attached an image. Use this URL directly in the generated app where relevant (as img src, background-image, etc.): ${msg.imageUrl}]\n\n${text}`;
        }
      }

      if (isLatest && fileData) {
        const context =
          mode === "edit" ? selectEditContext(fileData, text) : fileData;
        text +=
          "\n\nCurrent project files for context:\n" + JSON.stringify(context);
      }

      return {
        role: "user",
        content: text,
        ...(images.length > 0 ? { images } : {}),
      };
    }),
  );
}

// ─── Route ────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  const { userId: clerkId } = await auth();
  if (!clerkId) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { workspaceId, userId, messages, fileData, mode: rawMode } = body as {
    workspaceId: string | null;
    userId: string;
    messages: Message[];
    fileData: FileData | null;
    mode?: "generate" | "edit";
  };

  if (!messages?.length) {
    return Response.json({ message: "No messages provided" }, { status: 400 });
  }

  const mode = rawMode === "edit" ? "edit" : "generate";

  // ── Arcjet: rate limit, prompt injection, sensitive info ──────────────────
  // detectPromptInjectionMessage requires the actual user text to inspect.

  const arcjetReq = new Request(request.url, {
    method: request.method,
    headers: request.headers,
    body: JSON.stringify(body),
  });

  const lastUserMessage =
    [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const decision = await aj.protect(arcjetReq, {
    requested: 1,
    userId: clerkId,
    detectPromptInjectionMessage: lastUserMessage,
  });

  if (decision.isDenied()) {
    return Response.json(
      { message: decision.reason?.type ?? "Request blocked" },
      { status: 429 },
    );
  }

  const user = await db.orm.public.User.where({ id: userId, clerkId })
    .select("id", "credits")
    .first();

  if (!user)
    return Response.json({ message: "User not found" }, { status: 404 });
  if (user.credits < CREDIT_COST_PER_GENERATION) {
    return Response.json({ message: "Insufficient credits" }, { status: 402 });
  }

  const latestUserMessage = [...messages]
    .reverse()
    .find((m) => m.role === "user");
  const hasImageAttachment = Boolean(latestUserMessage?.imageUrl);
  const chain: ChainName = hasImageAttachment
    ? "image"
    : mode === "edit"
      ? "edit"
      : "text";

  // If no provider is configured/enabled for this chain, fail fast with 503
  // instead of starting an SSE stream only to fail.
  if (!hasAvailableModel(chain)) {
    return Response.json({ message: UNAVAILABLE_MESSAGE }, { status: 503 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const enqueue = (chunk: string) =>
        controller.enqueue(encoder.encode(chunk));

      try {
        enqueue(sseEvent("status", { message: "Generating your app…" }));

        const genMessages = await buildMessages(messages, fileData, mode);
        let writingAnnounced = false;
        let lastThoughtEmit = 0;

        const result = await generate({
          system: SYSTEM_PROMPT,
          messages: genMessages,
          chain,
          signal: request.signal,
          onThought(text) {
            const now = Date.now();
            if (now - lastThoughtEmit > 600) {
              const label = extractThoughtLabel(text);
              if (label) {
                enqueue(sseEvent("status", { message: label }));
                lastThoughtEmit = now;
              }
            }
          },
          onWriting() {
            if (!writingAnnounced) {
              enqueue(sseEvent("status", { message: "Writing code…" }));
              writingAnnounced = true;
            }
          },
          onStatus(message) {
            enqueue(sseEvent("status", { message }));
          },
        });

        const {
          app: { assistantMessage, title: aiTitle, files, dependencies },
          model,
        } = result;

        // ── Validate npm packages ──────────────────────────────────────────────

        enqueue(sseEvent("status", { message: "Validating packages…" }));
        const validatedDeps = await validateDependencies(dependencies);
        const newFileData: FileData = {
          files,
          dependencies: validatedDeps,
          title: aiTitle,
        };

        // ── Upsert workspace + deduct credit (single transaction) ──────────────

        enqueue(sseEvent("status", { message: "Saving…" }));

        const finalUserMessage = messages[messages.length - 1];
        const updatedMessages: Message[] = [
          ...messages,
          { role: "assistant", content: assistantMessage },
        ];

        const { workspace, creditsRemaining } = await db.transaction(
          async (tx) => {
            const ws = workspaceId
              ? await tx.orm.public.Workspace.where({ id: workspaceId, userId })
                  .select("id")
                  .updateFirst({
                    messages: updatedMessages as never,
                    fileData: newFileData as never,
                  })
              : await tx.orm.public.Workspace.select("id").create({
                  userId,
                  title: aiTitle ?? finalUserMessage.content.slice(0, 80),
                  messages: updatedMessages as never,
                  fileData: newFileData as never,
                });

            if (!ws) {
              throw new Error("Workspace not found");
            }

            const updatedUser = await tx.orm.public.User.where({ id: userId })
              .select("credits")
              .updateFirst((u, { fns }) => ({
                credits:
                  fns.raw`${u.credits} - ${CREDIT_COST_PER_GENERATION}`.returns(
                    "pg/int4@1",
                  ),
              }));

            return {
              workspace: ws,
              creditsRemaining:
                updatedUser?.credits ??
                user.credits - CREDIT_COST_PER_GENERATION,
            };
          },
        );

        // ── Emit final result ──────────────────────────────────────────────────

        enqueue(
          sseEvent("done", {
            workspaceId: workspace.id,
            assistantMessage,
            fileData: newFileData,
            creditsRemaining,
            model,
          }),
        );
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        console.error("[gen-ai-code] stream error:", err);
        const message =
          err instanceof LLMUnavailableError
            ? err.message
            : err instanceof LLMFatalError
              ? err.userMessage
              : "Something went wrong while generating your app. Please try again.";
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
