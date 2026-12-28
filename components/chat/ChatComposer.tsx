"use client";

import { useEffect, useRef } from "react";
import {
  ArrowUp,
  ImageIcon,
  Loader2,
  Paperclip,
  Square,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface ChatComposerProps {
  input: string;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  onAttachFile: (file: File) => Promise<string | null>;
  isGenerating: boolean;
  isImproving: boolean;
  noCredits: boolean;
  pendingImageUrl: string | null;
  onClearImage: () => void;
  isUploading: boolean;
}

export function ChatComposer({
  input,
  onInputChange,
  onSend,
  onStop,
  onAttachFile,
  isGenerating,
  isImproving,
  noCredits,
  pendingImageUrl,
  onClearImage,
  isUploading,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isBusy = isGenerating || isImproving;
  const canSubmit = input.trim().length > 0 && !isBusy && !noCredits;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [input]);

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) await onAttachFile(file);
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const imageFile = Array.from(e.clipboardData.files).find((file) =>
      file.type.startsWith("image/"),
    );
    if (!imageFile) return;
    e.preventDefault();
    await onAttachFile(imageFile);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const placeholder = noCredits
    ? "Upgrade to keep building…"
    : isImproving
      ? "Atelio Agent is improving your app…"
      : isGenerating
        ? "Generating…"
        : "Describe a change, or drop a screenshot…";

  return (
    <div className="border-t border-white/6 p-3">
      {pendingImageUrl && (
        <div className="relative mb-2 w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pendingImageUrl}
            alt="Attached reference"
            className="h-16 w-16 rounded-xl border border-white/10 object-cover"
          />
          <button
            onClick={onClearImage}
            aria-label="Remove attached image"
            className="absolute -top-1.5 -right-1.5 flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/85 text-white/70 hover:text-white"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </div>
      )}

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={async (e) => {
          e.preventDefault();
          const file = e.dataTransfer.files?.[0];
          if (file) await onAttachFile(file);
        }}
        className={cn(
          "rounded-xl border bg-white/[0.03] transition-colors",
          isBusy
            ? "border-white/5"
            : noCredits
              ? "border-white/5 opacity-60"
              : "border-white/10 focus-within:border-sky-400/35 focus-within:bg-white/[0.045]",
        )}
      >
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          disabled={isBusy || noCredits}
          placeholder={placeholder}
          rows={1}
          className="w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-[13px] text-white/85 placeholder:text-white/25 focus:outline-none disabled:cursor-not-allowed"
          style={{ maxHeight: 160 }}
        />

        <div className="flex items-center justify-between px-2 pb-2">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => fileRef.current?.click()}
              disabled={isBusy || isUploading || noCredits}
              aria-label="Attach a screenshot or mockup"
              className="h-7 w-7 rounded-lg text-white/35 hover:bg-white/8 hover:text-white/70 disabled:opacity-40"
            >
              {isUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : pendingImageUrl ? (
                <ImageIcon className="h-3.5 w-3.5 text-sky-300/80" />
              ) : (
                <Paperclip className="h-3.5 w-3.5" />
              )}
            </Button>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileInput}
            />
          </div>

          {isBusy ? (
            <Button
              size="icon"
              onClick={onStop}
              aria-label="Stop generation"
              className="h-7 w-7 rounded-lg bg-white/10 text-white/70 transition-all hover:bg-white/20 hover:text-white active:scale-95"
            >
              <Square className="h-3 w-3 fill-current" />
            </Button>
          ) : (
            <Button
              size="icon"
              onClick={onSend}
              disabled={!canSubmit}
              aria-label="Send prompt"
              className={cn(
                "h-7 w-7 rounded-lg transition-all",
                canSubmit
                  ? "bg-white text-black hover:bg-white/90 active:scale-95"
                  : "bg-white/8 text-white/20 shadow-none",
              )}
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      <p className="mt-1.5 text-center text-[10px] text-white/20">
        {isBusy
          ? "Click ■ to stop generation"
          : "⏎ send · Shift+⏎ new line · paste or drop an image"}
      </p>
    </div>
  );
}
