"use client";

import type { RefObject } from "react";
import ReactMarkdown from "react-markdown";
import { Loader2, Wand2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/Logo";
import { RemoteImage } from "@/components/RemoteImage";
import type { Message, StatusStep } from "@/types/worksapce";

interface ChatMessagesProps {
  messages: Message[];
  isGenerating: boolean;
  isImproving: boolean;
  statusLog: StatusStep[];
  userImageUrl?: string;
  userInitial: string;
  scrollRef: RefObject<HTMLDivElement | null>;
}

function StepCheck() {
  return (
    <svg className="h-3 w-3 text-white/25" viewBox="0 0 12 12" fill="none">
      <path
        d="M2 6l3 3 5-5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChatMessages({
  messages,
  isGenerating,
  isImproving,
  statusLog,
  userImageUrl,
  userInitial,
  scrollRef,
}: ChatMessagesProps) {
  const lastMessage = messages[messages.length - 1];
  const isStreamingAssistant = isImproving && lastMessage?.role === "assistant";

  return (
    <div
      ref={scrollRef}
      className="atelio-scroll flex-1 overflow-y-auto px-3 py-4"
    >
      {messages.length === 0 && !isGenerating && (
        <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
          <Logo markOnly size={28} />
          <p className="text-xs leading-relaxed text-white/30">
            Describe what you want to build, or attach a screenshot to match a
            design.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {messages.map((message, index) => {
          const isLast = index === messages.length - 1;
          const isLiveStream = isLast && isStreamingAssistant;

          if (message.role === "user") {
            return (
              <div key={index} className="flex items-start justify-end gap-2">
                <div className="max-w-[85%] space-y-1.5">
                  {message.imageUrl && (
                    <RemoteImage
                      src={message.imageUrl}
                      alt="Attached reference"
                      className="max-h-40 w-full rounded-xl border border-white/10 object-cover"
                    />
                  )}
                  <div className="rounded-2xl rounded-br-md border border-white/10 bg-white/8 px-3.5 py-2.5">
                    <p className="text-[13px] leading-relaxed break-words text-white/85 whitespace-pre-wrap">
                      {message.content}
                    </p>
                  </div>
                </div>

                {userImageUrl ? (
                  <RemoteImage
                    src={userImageUrl}
                    alt="You"
                    className="mt-0.5 h-6 w-6 shrink-0 rounded-full ring-1 ring-white/15"
                  />
                ) : (
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-semibold text-white/60">
                    {userInitial}
                  </div>
                )}
              </div>
            );
          }

          return (
            <div key={index} className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0">
                <Logo markOnly size={22} />
              </span>

              <div className="min-w-0 rounded-2xl rounded-tl-md border border-white/8 bg-white/[0.04] px-3.5 py-2.5">
                {isLiveStream && !message.content ? (
                  <div className="flex items-center gap-2">
                    <Wand2 className="h-3 w-3 shrink-0 animate-pulse text-sky-300/70" />
                    <span className="animate-pulse text-[12px] text-white/35">
                      AI is thinking…
                    </span>
                  </div>
                ) : isLiveStream ? (
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <Wand2 className="h-3 w-3 shrink-0 text-sky-300/70" />
                      <span className="text-[10px] font-medium tracking-wider text-sky-300/60 uppercase">
                        Agent reasoning
                      </span>
                    </div>
                    <p className="text-[12px] leading-relaxed break-words text-white/40">
                      {message.content}
                      <span className="ml-0.5 inline-block h-3 w-0.5 animate-[blink_1s_ease-in-out_infinite] bg-sky-300/70 align-middle" />
                    </p>
                  </div>
                ) : (
                  <div className="prose prose-sm prose-invert max-w-none text-[13px] leading-relaxed break-words text-white/70 [&_code]:rounded [&_code]:bg-white/10 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-xs [&_code]:break-all [&_code]:text-sky-300/80 [&_li]:my-0.5 [&_p]:my-1 [&_pre]:overflow-x-auto! [&_pre]:whitespace-pre-wrap! [&_ul]:my-1">
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isGenerating && (
          <div className="flex items-start gap-2">
            <span className="mt-0.5 shrink-0">
              <Logo markOnly size={22} />
            </span>
            <div className="rounded-2xl rounded-tl-md border border-white/8 bg-white/[0.04] px-3.5 py-3">
              <div className="space-y-2">
                {statusLog.map((step, index) => (
                  <div key={index} className="flex items-center gap-2.5">
                    <div className="flex h-4 w-4 shrink-0 items-center justify-center">
                      {step.status === "running" ? (
                        <Loader2 className="h-3 w-3 animate-spin text-sky-300/80" />
                      ) : (
                        <StepCheck />
                      )}
                    </div>
                    <span
                      className={cn(
                        "text-[12px] transition-colors duration-300",
                        step.status === "running"
                          ? "text-white/75"
                          : "text-white/25",
                      )}
                    >
                      {step.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
