"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChatPanel } from "./ChatPanel";
import { CodePanel } from "./CodePanel";
import { MobileBlocker } from "./MobileBlocker";
import { MIN_CREDITS_TO_GENERATE } from "@/lib/constants";
import { saveWorkspaceFiles } from "@/actions/workspace";
import { toast } from "sonner";
import type {
  Message,
  FileData,
  StatusStep,
  WorkspaceData,
} from "@/types/worksapce";

export type {
  MessageRole,
  Message,
  FileData,
  StatusStep,
} from "@/types/worksapce";

interface WorkspaceClientProps {
  initialPrompt: string | null;
  initialImageUrl?: string | null;
  workspace: WorkspaceData | null;
  userCredits: number;
  userId: string;
  userPlan: string;
}

function parseMessages(raw: unknown): Message[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (m): m is Message =>
      typeof m === "object" && m !== null && "role" in m && "content" in m,
  );
}

function parseFileData(raw: unknown): FileData | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  if (!f.files || !f.dependencies) return null;
  return raw as FileData;
}

export function WorkspaceClient({
  initialPrompt,
  initialImageUrl,
  workspace,
  userCredits,
  userId,
  userPlan,
}: WorkspaceClientProps) {
  const [workspaceId, setWorkspaceId] = useState<string | null>(
    workspace?.id ?? null,
  );
  const [messages, setMessages] = useState<Message[]>(
    parseMessages(workspace?.messages),
  );
  const [fileData, setFileData] = useState<FileData | null>(
    parseFileData(workspace?.fileData),
  );
  const [credits, setCredits] = useState(userCredits);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusLog, setStatusLog] = useState<StatusStep[]>([]);
  const [isImproving, setIsImproving] = useState(false);
  const [generationStartedAt, setGenerationStartedAt] = useState<number | null>(
    null,
  );
  const [improveStartedAt, setImproveStartedAt] = useState<number | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // AbortController refs — used to cancel in-flight streams
  const generateAbortRef = useRef<AbortController | null>(null);
  const improveAbortRef = useRef<AbortController | null>(null);

  // Refs to avoid stale closures in callbacks
  const messagesRef = useRef<Message[]>(messages);
  const workspaceIdRef = useRef<string | null>(workspaceId);
  const fileDataRef = useRef<FileData | null>(fileData);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    workspaceIdRef.current = workspaceId;
  }, [workspaceId]);
  useEffect(() => {
    fileDataRef.current = fileData;
  }, [fileData]);

  // NOTE: a brand-new prompt from the landing page / /chat arrives with a
  // different `key` on the workspace page, which remounts this client with
  // fresh state. Nothing to reset here — see app/(main)/workspace/page.tsx.

  const pushStep = (label: string) => {
    setStatusLog((prev) => [
      ...prev.map((s, i) =>
        i === prev.length - 1 ? { ...s, status: "done" as const } : s,
      ),
      { label, status: "running" as const },
    ]);
  };

  const completeSteps = () => {
    setStatusLog((prev) =>
      prev.map((s, i) =>
        i === prev.length - 1 ? { ...s, status: "done" as const } : s,
      ),
    );
  };

  const handleGenerate = useCallback(
    async (prompt: string, imageUrl?: string, mode?: "generate" | "edit") => {
      if (isGenerating || isImproving) return;
      if (credits < MIN_CREDITS_TO_GENERATE) return;

      const userMessage: Message = {
        role: "user",
        content: prompt,
        ...(imageUrl ? { imageUrl } : {}),
      };

      const currentMessages = messagesRef.current;
      const currentWorkspaceId = workspaceIdRef.current;

      setMessages((prev) => [...prev, userMessage]);
      messagesRef.current = [...currentMessages, userMessage];
      setIsGenerating(true);
      setGenerationStartedAt(Date.now());
      setStatusLog([{ label: "Thinking…", status: "running" }]);

      const abortController = new AbortController();
      generateAbortRef.current = abortController;

      try {
        const conversationHistory = [...currentMessages, userMessage];

        const res = await fetch("/api/gen-ai-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: abortController.signal,
          body: JSON.stringify({
            workspaceId: currentWorkspaceId,
            userId,
            messages: conversationHistory,
            fileData: fileDataRef.current,
            ...(mode ? { mode } : {}),
          }),
        });

        if (res.status === 402) {
          setMessages((prev) => prev.slice(0, -1));
          return;
        }
        if (res.status === 429) {
          toast.error("Too many requests. Please slow down.");
          setMessages((prev) => prev.slice(0, -1));
          return;
        }
        if (!res.ok || !res.body) {
          let message = "Generation failed. Please try again.";
          try {
            const data = (await res.json()) as { message?: unknown };
            if (typeof data.message === "string" && data.message) {
              message = data.message;
            }
          } catch {
            // non-JSON error response
          }
          throw new Error(message);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let streamError: string | null = null;

        while (!streamError) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            let event: Record<string, unknown>;
            try {
              event = JSON.parse(line.slice(6));
            } catch {
              continue; // skip malformed SSE lines
            }

            if (event.type === "status") {
              pushStep(event.message as string);
            } else if (event.type === "done") {
              completeSteps();
              setWorkspaceId(event.workspaceId as string);
              workspaceIdRef.current = event.workspaceId as string;
              setFileData(event.fileData as FileData);
              fileDataRef.current = event.fileData as FileData;
              setHasUnsavedChanges(false);
              setCredits(event.creditsRemaining as number);
              setMessages((prev) => [
                ...prev,
                {
                  role: "assistant",
                  content: event.assistantMessage as string,
                },
              ]);
              window.history.replaceState(
                null,
                "",
                `/workspace?id=${event.workspaceId}`,
              );
            } else if (event.type === "error") {
              streamError =
                (event.message as string) ?? "Something went wrong.";
              break;
            }
          }
        }

        if (streamError) throw new Error(streamError);
      } catch (err) {
        // User-initiated stop — silently roll back the user message
        if (err instanceof Error && err.name === "AbortError") {
          setMessages((prev) => prev.slice(0, -1));
          return;
        }
        console.error(err);
        toast.error(
          err instanceof Error ? err.message : "Something went wrong.",
        );
        setMessages((prev) => prev.slice(0, -1));
      } finally {
        generateAbortRef.current = null;
        setIsGenerating(false);
        setGenerationStartedAt(null);
        setStatusLog([]);
      }
    },
    [credits, isGenerating, isImproving, userId],
  );

  const handleImprove = useCallback(
    async (userRequest: string) => {
      if (isGenerating || isImproving) return;
      if (credits < MIN_CREDITS_TO_GENERATE) return;
      if (!workspaceIdRef.current) return;

      const currentFileData = fileDataRef.current;
      if (!currentFileData) return;

      setIsImproving(true);
      setImproveStartedAt(Date.now());

      setMessages((prev) => [
        ...prev,
        { role: "user", content: userRequest },
        { role: "assistant", content: "" }, // placeholder, updated live
      ]);

      const abortController = new AbortController();
      improveAbortRef.current = abortController;

      try {
        const res = await fetch("/api/improve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: abortController.signal,
          body: JSON.stringify({
            userId,
            workspaceId: workspaceIdRef.current,
            userRequest,
            fileData: currentFileData,
          }),
        });

        if (res.status === 403) {
          toast.error(
            "Upgrade to Starter or Pro to use Improve with Atelio Agent.",
          );
          setMessages((prev) => prev.slice(0, -2));
          return;
        }
        if (res.status === 402) {
          toast.error("Not enough credits.");
          setMessages((prev) => prev.slice(0, -2));
          return;
        }
        if (!res.ok || !res.body) {
          let message = "Improve failed. Please try again.";
          try {
            const data = (await res.json()) as { message?: unknown };
            if (typeof data.message === "string" && data.message) {
              message = data.message;
            }
          } catch {
            // non-JSON error response
          }
          throw new Error(message);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulatedThinking = "";
        let streamError: string | null = null;

        while (!streamError) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            let event: Record<string, unknown>;
            try {
              event = JSON.parse(line.slice(6));
            } catch {
              continue; // skip malformed SSE lines
            }

            if (event.type === "thinking") {
              accumulatedThinking += event.text as string;
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  role: "assistant",
                  content: accumulatedThinking,
                };
                return updated;
              });
            } else if (event.type === "done") {
              setFileData(event.fileData as FileData);
              fileDataRef.current = event.fileData as FileData;
              setHasUnsavedChanges(false);
              setCredits(event.creditsRemaining as number);
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  role: "assistant",
                  content: event.summary as string,
                };
                return updated;
              });
            } else if (event.type === "error") {
              streamError =
                (event.message as string) ?? "Something went wrong.";
              break;
            }
          }
        }

        if (streamError) throw new Error(streamError);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          setMessages((prev) => prev.slice(0, -2));
          return;
        }
        toast.error(err instanceof Error ? err.message : "Improve failed.");
        setMessages((prev) => prev.slice(0, -2));
      } finally {
        improveAbortRef.current = null;
        setIsImproving(false);
        setImproveStartedAt(null);
      }
    },
    [credits, isGenerating, isImproving, userId],
  );

  // Cancel whichever stream is currently in-flight
  const handleStop = useCallback(() => {
    generateAbortRef.current?.abort();
    improveAbortRef.current?.abort();
  }, []);

  // Manual edits in the code editor flow into fileData so exports, saving and
  // follow-up prompts all see the latest code.
  const handleFileEdit = useCallback((edits: Record<string, string>) => {
    setHasUnsavedChanges(true);
    setFileData((prev) => {
      if (!prev) return prev;
      const files = { ...prev.files };
      for (const [path, code] of Object.entries(edits)) {
        files[path] = { code };
      }
      const next = { ...prev, files };
      fileDataRef.current = next;
      return next;
    });
  }, []);

  const handleSave = useCallback(async () => {
    const currentWorkspaceId = workspaceIdRef.current;
    const currentFileData = fileDataRef.current;
    if (!currentWorkspaceId || !currentFileData || isSaving) return;

    setIsSaving(true);
    try {
      await saveWorkspaceFiles(currentWorkspaceId, currentFileData);
      setHasUnsavedChanges(false);
      toast.success("Changes saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Saving failed.");
    } finally {
      setIsSaving(false);
    }
  }, [isSaving]);

  const appTitle = fileData?.title ?? workspace?.title ?? null;

  return (
    <>
      {/* Mobile blocker — visible only on small screens */}
      <div className="md:hidden">
        <MobileBlocker />
      </div>

      {/* Workspace — visible only on md+ screens */}
      <div className="hidden h-[calc(100vh-4rem)] overflow-hidden bg-[#0b0c11] md:flex">
        <ChatPanel
          isImproving={isImproving}
          messages={messages}
          isGenerating={isGenerating}
          statusLog={statusLog}
          credits={credits}
          initialPrompt={initialPrompt}
          initialImageUrl={initialImageUrl}
          onGenerate={handleGenerate}
          onStop={handleStop}
          userId={userId}
          workspaceId={workspaceId}
          appTitle={appTitle}
        />
        <CodePanel
          fileData={fileData}
          isGenerating={isGenerating}
          statusLog={statusLog}
          onImprove={handleImprove}
          onFixError={(error) =>
            handleGenerate(
              `There is an error in the preview:\n\n\`\`\`\n${error}\n\`\`\`\n\nPlease fix it.`,
              undefined,
              "edit",
            )
          }
          onFileEdit={handleFileEdit}
          onSave={handleSave}
          isSaving={isSaving}
          hasUnsavedChanges={hasUnsavedChanges}
          appTitle={appTitle}
          isImproving={isImproving}
          isProUser={userPlan === "pro"}
          workspaceId={workspaceId}
          userId={userId}
          startedAt={generationStartedAt ?? improveStartedAt}
        />
      </div>
    </>
  );
}
