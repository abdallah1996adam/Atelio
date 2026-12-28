"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, SignInButton } from "@clerk/nextjs";
import { ArrowRight, ImagePlus, Loader2, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PLACEHOLDERS, SUGGESTIONS } from "@/lib/data";
import { useImageAttachment } from "@/hooks/use-image-attachment";

interface PromptComposerProps {
  autoFocus?: boolean;
  showSuggestions?: boolean;
  className?: string;
}

export function PromptComposer({
  autoFocus = false,
  showSuggestions = true,
  className,
}: PromptComposerProps) {
  const { isSignedIn, userId } = useAuth();
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [prompt, setPrompt] = useState("");
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const { imageUrl, isUploading, attach, clear } = useImageAttachment({
    userId: userId ?? "anonymous",
    workspaceId: null,
  });

  useEffect(() => {
    if (isFocused || prompt) return;
    const timer = setInterval(() => {
      setPlaceholderIndex((index) => (index + 1) % PLACEHOLDERS.length);
    }, 3200);
    return () => clearInterval(timer);
  }, [isFocused, prompt]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 208) + "px";
  }, [prompt]);

  const handleSubmit = () => {
    const trimmed = prompt.trim();
    if (!trimmed || !isSignedIn) return;
    const params = new URLSearchParams({ prompt: trimmed });
    if (imageUrl) params.set("image", imageUrl);
    router.push(`/workspace?${params.toString()}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) await attach(file);
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const file = Array.from(e.clipboardData.files).find((f) =>
      f.type.startsWith("image/"),
    );
    if (!file) return;
    e.preventDefault();
    await attach(file);
  };

  const canSubmit = prompt.trim().length > 0;

  return (
    <div className={cn("w-full", className)}>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={async (e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) await attach(file);
        }}
        className={cn(
          "atelio-glass rounded-2xl p-1.5 transition-all duration-200",
          isFocused
            ? "border-sky-300/25 atelio-ring-glow"
            : "hover:border-white/12",
        )}
      >
        {imageUrl && (
          <div className="relative m-1.5 w-fit">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt="Attached reference"
              className="h-20 w-28 rounded-xl border border-white/10 object-cover"
            />
            <button
              onClick={clear}
              aria-label="Remove attached image"
              className="absolute -top-1.5 -right-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/85 text-white/70 hover:text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <textarea
          ref={textareaRef}
          autoFocus={autoFocus}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={PLACEHOLDERS[placeholderIndex]}
          rows={1}
          className="w-full resize-none bg-transparent px-4 pt-4 pb-3 text-[15px] leading-relaxed text-white/90 placeholder:text-white/25 focus:outline-none"
          style={{ minHeight: 64, maxHeight: 208 }}
        />

        <div className="flex items-center justify-between gap-2 px-2 pb-1.5">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => fileRef.current?.click()}
              disabled={isUploading || !isSignedIn}
              aria-label="Attach a screenshot or mockup"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/8 bg-white/[0.03] text-white/45 transition-colors hover:border-white/15 hover:text-white/80 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/6 bg-white/[0.02] px-2.5 text-[11px] font-medium text-white/35">
              <Sparkles className="h-3 w-3 text-sky-300/70" />
              Powered by AI
            </span>

            <span className="hidden text-[11px] text-white/20 sm:inline">
              ⏎ to generate · Shift+⏎ new line
            </span>
          </div>

          {isSignedIn ? (
            <Button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className={cn(
                "h-9 cursor-pointer rounded-xl px-4 text-[13px] font-semibold transition-all",
                canSubmit
                  ? "bg-white text-black hover:bg-white/90 active:scale-[0.98]"
                  : "bg-white/8 text-white/30 shadow-none",
              )}
            >
              Generate
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <SignInButton mode="modal">
              <Button className="h-9 cursor-pointer rounded-xl bg-white px-4 text-[13px] font-semibold text-black hover:bg-white/90">
                Generate
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </SignInButton>
          )}
        </div>
      </div>

      {showSuggestions && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.slice(0, 4).map((suggestion) => (
            <button
              key={suggestion}
              onClick={() => {
                setPrompt(suggestion);
                textareaRef.current?.focus();
              }}
              className="cursor-pointer rounded-full border border-white/8 bg-white/[0.03] px-3 py-1.5 text-xs text-white/45 transition-colors hover:border-sky-300/25 hover:bg-sky-400/5 hover:text-white/85"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
