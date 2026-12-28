"use client";

/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  SandpackCodeEditor,
  SandpackFileExplorer,
  SandpackPreview,
  useSandpack,
} from "@codesandbox/sandpack-react";
import { AlertTriangle, Bot, Loader2 } from "lucide-react";
import { RingLoader } from "react-spinners";
import JSZip from "jszip";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ElapsedTimer } from "@/components/elapsed-timer";
import { exportWorkspace } from "@/actions/workspace";
import type { FileData, StatusStep } from "@/types/worksapce";
import { BASE_DEPENDENCIES, type PanelTab } from "./config";
import { PanelToolbar } from "./PanelToolbar";
import { useSandpackFileSync } from "./use-sandpack-file-sync";

interface SandpackWorkspaceProps {
  fileData: FileData | null;
  isGenerating: boolean;
  isImproving: boolean;
  statusLog: StatusStep[];
  startedAt: number | null;
  appTitle: string | null;
  isProUser: boolean;
  workspaceId: string | null;
  userId: string;
  onImprove: (userRequest: string) => Promise<void>;
  onFixError: (error: string) => Promise<void>;
  onUserEdit: (edits: Record<string, string>) => void;
  onSave: () => Promise<void>;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "atelio-app"
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function SandpackWorkspace({
  fileData,
  isGenerating,
  isImproving,
  statusLog,
  startedAt,
  appTitle,
  isProUser,
  workspaceId,
  userId,
  onImprove,
  onFixError,
  onUserEdit,
  onSave,
  isSaving,
  hasUnsavedChanges,
}: SandpackWorkspaceProps) {
  const { sandpack, listen } = useSandpack();
  const [tab, setTab] = useState<PanelTab>("split");
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isExportingWorkspace, setIsExportingWorkspace] = useState(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  // Two-way sync: editor edits flow up, AI updates flow down + live recompile.
  useSandpackFileSync({ sandpack, fileData, onUserEdit });

  // Sandpack runtime / compile errors surface as a fixable banner.
  useEffect(() => {
    unsubscribeRef.current = listen((msg) => {
      if (
        msg.type === "action" &&
        "action" in msg &&
        msg.action === "show-error"
      ) {
        setPreviewError(
          "message" in msg && typeof msg.message === "string"
            ? msg.message
            : "An error occurred in the preview.",
        );
        return;
      }
      if (msg.type === "compile") {
        setPreviewError(
          "message" in msg && typeof msg.message === "string"
            ? msg.message
            : "Compile error in preview.",
        );
        return;
      }
      if (msg.type === "success") setPreviewError(null);
    });
    return () => unsubscribeRef.current?.();
  }, [listen]);

  useEffect(() => {
    if (isGenerating || isImproving) setPreviewError(null);
  }, [isGenerating, isImproving]);

  const handleExportZip = useCallback(async () => {
    if (isExportingZip) return;
    setIsExportingZip(true);
    try {
      const filesToZip =
        Object.keys(sandpack.files).length > 0
          ? sandpack.files
          : (fileData?.files ?? {});

      const dependencies = {
        ...BASE_DEPENDENCIES,
        ...(fileData?.dependencies ?? {}),
      };

      const zip = new JSZip();
      const projectName = slugify(appTitle ?? "atelio-app");

      zip.file(
        "package.json",
        JSON.stringify(
          {
            name: projectName,
            version: "1.0.0",
            private: true,
            dependencies: {
              react: "^18.2.0",
              "react-dom": "^18.2.0",
              "react-scripts": "5.0.1",
              ...dependencies,
            },
            scripts: {
              start: "react-scripts start",
              build: "react-scripts build",
            },
            browserslist: {
              production: [">0.2%", "not dead", "not op_mini all"],
              development: ["last 1 chrome version"],
            },
          },
          null,
          2,
        ),
      );

      zip.file(
        "public/index.html",
        `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${appTitle ?? "Atelio App"}</title>
    <script src="https://cdn.tailwindcss.com"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`,
      );

      for (const [filePath, fileObj] of Object.entries(filesToZip)) {
        const code =
          typeof fileObj === "object" && fileObj !== null && "code" in fileObj
            ? (fileObj as { code: string }).code
            : "";
        const zipPath = filePath.startsWith("/")
          ? `src${filePath}`
          : `src/${filePath}`;
        zip.file(zipPath, code);
      }

      zip.file(
        "src/index.js",
        `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<React.StrictMode><App /></React.StrictMode>);`,
      );

      zip.file(
        "README.md",
        `# ${appTitle ?? "Atelio App"}\n\nGenerated with [Atelio](https://atelio.app).\n\n## Getting started\n\n\`\`\`bash\nnpm install\nnpm start\n\`\`\`\n`,
      );

      const blob = await zip.generateAsync({ type: "blob" });
      triggerDownload(blob, `${projectName}.zip`);
    } catch (err) {
      console.error("Export failed:", err);
    } finally {
      setIsExportingZip(false);
    }
  }, [appTitle, fileData, isExportingZip, sandpack.files]);

  const handleExportWorkspace = useCallback(async () => {
    if (isExportingWorkspace || !workspaceId) return;
    setIsExportingWorkspace(true);
    try {
      const data = await exportWorkspace(workspaceId, userId);
      if (!data) return;
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      triggerDownload(
        blob,
        `${slugify(appTitle ?? "atelio-app")}-workspace.json`,
      );
    } catch (err) {
      console.error("Workspace export failed:", err);
    } finally {
      setIsExportingWorkspace(false);
    }
  }, [appTitle, isExportingWorkspace, userId, workspaceId]);

  const showCode = tab === "code" || tab === "split";
  const showPreview = tab === "preview" || tab === "split";
  const currentStepLabel =
    statusLog[statusLog.length - 1]?.label ?? "Generating…";
  const isBusy = isGenerating || isImproving;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelToolbar
        tab={tab}
        onTabChange={setTab}
        onImprove={onImprove}
        isImproving={isImproving}
        isProUser={isProUser}
        canImprove={Boolean(fileData)}
        onExportZip={handleExportZip}
        isExportingZip={isExportingZip}
        canExportZip={Boolean(fileData)}
        onExportWorkspace={handleExportWorkspace}
        isExportingWorkspace={isExportingWorkspace}
        canExportWorkspace={Boolean(workspaceId)}
        onSave={onSave}
        isSaving={isSaving}
        hasUnsavedChanges={hasUnsavedChanges}
        canSave={Boolean(workspaceId)}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* ── Code pane ─────────────────────────────────────────────── */}
        <div
          className={cn(
            "min-w-0 border-r border-white/6",
            showCode && showPreview ? "flex w-1/2" : "flex flex-1",
            !showCode && "hidden",
          )}
        >
          <SandpackFileExplorer
            style={{ height: "100%", width: 164, minWidth: 164 }}
          />
          <SandpackCodeEditor
            style={{ height: "100%", flex: 1, minWidth: 0 }}
            showTabs
            showLineNumbers
            showInlineErrors
            closableTabs
          />
        </div>

        {/* ── Preview pane ──────────────────────────────────────────── */}
        <div
          className={cn(
            "relative min-w-0 flex-1 bg-[#0c0d12]",
            !showPreview && "hidden",
          )}
        >
          <SandpackPreview
            style={{ height: "100%", width: "100%" }}
            showOpenInCodeSandbox={false}
            showNavigator={false}
          />

          {previewError && !isBusy && (
            <div className="absolute inset-x-0 bottom-0 z-20 border-t border-red-500/20 bg-[#1a0d10]/95 p-3 backdrop-blur">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400/80" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-red-300/90">
                    Preview error
                  </p>
                  <p className="max-h-16 overflow-y-auto break-all text-[11px] leading-relaxed text-red-200/50">
                    {previewError}
                  </p>
                </div>
                <Button
                  onClick={() => onFixError(previewError)}
                  variant="destructive"
                  className="h-7 shrink-0 cursor-pointer rounded-lg px-2.5 text-[12px]"
                >
                  <Bot className="h-3 w-3" />
                  Fix with AI
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* ── Busy overlay ──────────────────────────────────────────── */}
        {isBusy && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-[#08090d]/85 backdrop-blur-sm">
            <RingLoader color="#7dd3fc" size={56} speedMultiplier={0.8} />
            <div className="flex flex-col items-center gap-1.5">
              <p className="flex items-center gap-2 text-sm font-medium text-white/70">
                {isImproving && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
                )}
                {isImproving
                  ? "Improving with Atelio Agent…"
                  : currentStepLabel}
              </p>
              <ElapsedTimer startedAt={startedAt} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
