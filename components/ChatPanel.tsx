"use client";

import { useEffect, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { PricingModal } from "@/components/PricingModal";
import { ChatMessages } from "@/components/chat/ChatMessages";
import { ChatComposer } from "@/components/chat/ChatComposer";
import { useImageAttachment } from "@/hooks/use-image-attachment";
import type { Message, StatusStep } from "@/types/worksapce";

interface ChatPanelProps {
  messages: Message[];
  isGenerating: boolean;
  isImproving: boolean;
  statusLog: StatusStep[];
  credits: number;
  initialPrompt: string | null;
  initialImageUrl?: string | null;
  onGenerate: (prompt: string, imageUrl?: string) => Promise<void>;
  onStop: () => void;
  userId: string;
  workspaceId: string | null;
  appTitle: string | null;
}

export function ChatPanel({
  messages,
  isGenerating,
  isImproving,
  statusLog,
  credits,
  initialPrompt,
  initialImageUrl,
  onGenerate,
  onStop,
  userId,
  workspaceId,
  appTitle,
}: ChatPanelProps) {
  const { user } = useUser();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const [input, setInput] = useState("");
  const {
    imageUrl: pendingImageUrl,
    isUploading,
    attach,
    clear,
  } = useImageAttachment({ userId, workspaceId });

  // Tracks the last prompt we auto-submitted so navigating with a brand-new
  // prompt always fires exactly once.
  const autoSubmittedPromptRef = useRef<string | null>(null);
  const noCredits = credits <= 0;

  // Auto-scroll on new messages or streaming updates
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, isGenerating, isImproving]);

  // Kick off generation for a prompt handed over from the landing page / /chat.
  useEffect(() => {
    if (!initialPrompt) return;
    if (autoSubmittedPromptRef.current === initialPrompt) return;
    if (messages.length > 0 || isGenerating) return;

    autoSubmittedPromptRef.current = initialPrompt;
    void onGenerate(initialPrompt, initialImageUrl ?? undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt, initialImageUrl, messages.length, isGenerating]);

  const handleSubmit = async () => {
    const trimmed = input.trim();
    if (!trimmed || isGenerating || isImproving || noCredits) return;
    const attachedImage = pendingImageUrl ?? undefined;
    setInput("");
    clear();
    await onGenerate(trimmed, attachedImage);
  };

  return (
    <div className="flex w-[336px] shrink-0 flex-col border-r border-white/6 bg-[#0b0c11]">
      {/* Header */}
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-white/6 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-sky-400" />
          <span className="truncate text-[13px] font-medium text-white/85">
            {appTitle ?? "New project"}
          </span>
        </div>

        <PricingModal reason={noCredits ? "credits" : "upgrade"}>
          <span
            className={cn(
              "shrink-0 cursor-pointer rounded-full border px-2 py-0.5 text-[11px] transition-colors",
              noCredits
                ? "border-red-500/20 bg-red-500/10 text-red-300/90 hover:bg-red-500/20"
                : "border-white/8 bg-white/5 text-white/40 hover:bg-white/10 hover:text-white/70",
            )}
          >
            {noCredits
              ? "No credits · Upgrade"
              : `${credits} credit${credits !== 1 ? "s" : ""}`}
          </span>
        </PricingModal>
      </div>

      <ChatMessages
        messages={messages}
        isGenerating={isGenerating}
        isImproving={isImproving}
        statusLog={statusLog}
        userImageUrl={user?.imageUrl}
        userInitial={user?.firstName?.[0] ?? "U"}
        scrollRef={scrollContainerRef}
      />

      {noCredits && (
        <div className="mx-3 mb-2 rounded-xl border border-red-500/15 bg-red-950/30 px-4 py-3">
          <p className="mb-2 text-[12px] font-medium text-red-300/80">
            All credits used
          </p>
          <PricingModal reason="credits">
            <span className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-xs text-black active:scale-95">
              <Sparkles className="h-3 w-3" />
              Upgrade plan
            </span>
          </PricingModal>
        </div>
      )}

      <ChatComposer
        input={input}
        onInputChange={setInput}
        onSend={handleSubmit}
        onStop={onStop}
        onAttachFile={attach}
        isGenerating={isGenerating}
        isImproving={isImproving}
        noCredits={noCredits}
        pendingImageUrl={pendingImageUrl}
        onClearImage={clear}
        isUploading={isUploading}
      />
    </div>
  );
}
