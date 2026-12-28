"use client";

import { SandpackProvider, useSandpack } from "@codesandbox/sandpack-react";
import type { FileData, StatusStep } from "@/types/worksapce";
import { useEffect, useMemo, useRef } from "react";
import {
  atelioSandpackTheme,
  BASE_DEPENDENCIES,
  PLACEHOLDER_FILES,
} from "./code-panel/config";
import { SandpackWorkspace } from "./code-panel/SandpackWorkspace";

export interface CodePanelProps {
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
  onFileEdit: (edits: Record<string, string>) => void;
  onSave: () => Promise<void>;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
}

/**
 * Starts the sandbox exactly once, after the preview iframe has registered.
 *
 * Sandpack's built-in `autorun` effect calls `runSandpack()` twice in React
 * StrictMode, racing two clients on the same iframe. The second client then
 * replaces the first in the client registry without ever registering its
 * channel, so its status never reaches "done" and file updates never reach the
 * bundler. Guarding the call with a ref keeps a single healthy client.
 */
function SandpackBoot() {
  const { sandpack } = useSandpack();
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void sandpack.runSandpack();
  }, [sandpack]);

  return null;
}

/**
 * Owns the Sandpack provider. The provider is keyed on the *set of file paths*
 * only — content changes are pushed through `sandpack.updateFile()` so the
 * preview recompiles live without ever remounting the sandbox.
 */
export function CodePanel({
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
  onFileEdit,
  onSave,
  isSaving,
  hasUnsavedChanges,
}: CodePanelProps) {
  const files = fileData?.files ?? PLACEHOLDER_FILES;

  const dependencies = useMemo(
    () => ({ ...BASE_DEPENDENCIES, ...(fileData?.dependencies ?? {}) }),
    [fileData?.dependencies],
  );

  const filePathKey = Object.keys(files).sort().join("|");

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#0b0c11]">
      <SandpackProvider
        key={filePathKey}
        template="react"
        theme={atelioSandpackTheme}
        files={files}
        customSetup={{ dependencies }}
        options={{
          autorun: false,
          externalResources: ["https://cdn.tailwindcss.com"],
          recompileMode: "delayed",
          recompileDelay: 250,
        }}
        style={{ height: "100%" }}
      >
        <SandpackWorkspace
          fileData={fileData}
          isGenerating={isGenerating}
          isImproving={isImproving}
          statusLog={statusLog}
          startedAt={startedAt}
          appTitle={appTitle}
          isProUser={isProUser}
          workspaceId={workspaceId}
          userId={userId}
          onImprove={onImprove}
          onFixError={onFixError}
          onUserEdit={onFileEdit}
          onSave={onSave}
          isSaving={isSaving}
          hasUnsavedChanges={hasUnsavedChanges}
        />
        <SandpackBoot />
      </SandpackProvider>
    </div>
  );
}
