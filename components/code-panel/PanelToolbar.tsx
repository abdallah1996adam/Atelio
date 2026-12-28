"use client";

import { useState } from "react";
import {
  ArrowUp,
  Bot,
  Check,
  Code2,
  Columns2,
  Download,
  Eye,
  Loader2,
  Save,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PricingModal } from "@/components/PricingModal";
import type { PanelTab } from "./config";

interface PanelToolbarProps {
  tab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  onImprove: (userRequest: string) => Promise<void>;
  isImproving: boolean;
  isProUser: boolean;
  canImprove: boolean;
  onExportZip: () => Promise<void>;
  isExportingZip: boolean;
  canExportZip: boolean;
  onExportWorkspace: () => Promise<void>;
  isExportingWorkspace: boolean;
  canExportWorkspace: boolean;
  onSave: () => Promise<void>;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  canSave: boolean;
}

const TABS: Array<{ id: PanelTab; label: string; icon: typeof Eye }> = [
  { id: "preview", label: "Preview", icon: Eye },
  { id: "split", label: "Split", icon: Columns2 },
  { id: "code", label: "Code", icon: Code2 },
];

export function PanelToolbar({
  tab,
  onTabChange,
  onImprove,
  isImproving,
  isProUser,
  canImprove,
  onExportZip,
  isExportingZip,
  canExportZip,
  onExportWorkspace,
  isExportingWorkspace,
  canExportWorkspace,
  onSave,
  isSaving,
  hasUnsavedChanges,
  canSave,
}: PanelToolbarProps) {
  const [improveInput, setImproveInput] = useState("");
  const [showImproveInput, setShowImproveInput] = useState(false);

  const submitImprove = async () => {
    const trimmed = improveInput.trim();
    if (!trimmed || isImproving) return;
    setImproveInput("");
    setShowImproveInput(false);
    await onImprove(trimmed);
  };

  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-white/6 bg-[#0b0c11]/80 px-2 backdrop-blur">
      {/* View switcher */}
      <div className="flex items-center gap-0.5 rounded-lg border border-white/6 bg-white/[0.03] p-0.5">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            className={cn(
              "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition-colors",
              tab === id
                ? "bg-white/10 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
                : "text-white/40 hover:bg-white/5 hover:text-white/70",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      <div className="flex min-w-0 items-center gap-1.5">
        {/* Save manual edits */}
        {canSave && hasUnsavedChanges && (
          <Button
            variant="ghost"
            onClick={onSave}
            disabled={isSaving}
            className="h-7 cursor-pointer gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[12px] text-white/70 hover:bg-white/10 hover:text-white"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save
          </Button>
        )}
        {canSave && !hasUnsavedChanges && (
          <span className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-[12px] text-white/25">
            <Check className="h-3.5 w-3.5" />
            Saved
          </span>
        )}

        {/* Improve with the Atelio Agent (Pro) */}
        {isProUser ? (
          showImproveInput ? (
            <div className="flex items-center gap-1.5">
              <div className="relative flex items-center">
                <Bot className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-sky-300" />
                <input
                  autoFocus
                  value={improveInput}
                  onChange={(e) => setImproveInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitImprove();
                    if (e.key === "Escape") setShowImproveInput(false);
                  }}
                  placeholder="What should I improve?"
                  className="h-7 w-56 rounded-lg border border-sky-400/25 bg-sky-500/5 pl-8 pr-3 text-xs text-white/85 placeholder:text-white/30 focus:border-sky-300/50 focus:outline-none focus:ring-1 focus:ring-sky-300/25"
                />
              </div>
              <button
                onClick={submitImprove}
                disabled={!improveInput.trim() || isImproving}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-sky-400/30 bg-sky-400/15 text-sky-200 transition-colors hover:bg-sky-400/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isImproving ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <ArrowUp className="h-3 w-3" />
                )}
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowImproveInput(true)}
              disabled={isImproving || !canImprove}
              className="group inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/20 bg-gradient-to-r from-sky-500/12 via-blue-500/10 to-cyan-400/12 px-2.5 text-[12px] font-medium text-sky-100/90 transition-colors hover:border-sky-300/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isImproving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
              ) : (
                <Bot className="h-3.5 w-3.5 text-sky-300" />
              )}
              {isImproving ? "Improving…" : "Improve"}
              {!isImproving && (
                <span className="rounded bg-sky-400/15 px-1 py-0.5 text-[9px] font-semibold leading-none tracking-wide text-sky-200">
                  PRO
                </span>
              )}
            </button>
          )
        ) : (
          <PricingModal reason="upgrade">
            <span className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-sky-400/20 bg-gradient-to-r from-sky-500/12 via-blue-500/10 to-cyan-400/12 px-2.5 text-[12px] font-medium text-sky-100/90 transition-colors hover:border-sky-300/40 hover:text-white">
              <Bot className="h-3.5 w-3.5 text-sky-300" />
              Improve
              <span className="rounded bg-sky-400/15 px-1 py-0.5 text-[9px] font-semibold leading-none tracking-wide text-sky-200">
                PRO
              </span>
            </span>
          </PricingModal>
        )}

        <Button
          variant="ghost"
          onClick={onExportZip}
          disabled={isExportingZip || !canExportZip}
          className="h-7 cursor-pointer gap-1.5 rounded-lg px-2 text-[12px] text-white/50 hover:bg-white/5 hover:text-white/90"
        >
          {isExportingZip ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          ZIP
        </Button>

        <Button
          variant="ghost"
          onClick={onExportWorkspace}
          disabled={isExportingWorkspace || !canExportWorkspace}
          className="h-7 cursor-pointer gap-1.5 rounded-lg px-2 text-[12px] text-white/50 hover:bg-white/5 hover:text-white/90"
        >
          {isExportingWorkspace ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          Workspace
        </Button>
      </div>
    </div>
  );
}
