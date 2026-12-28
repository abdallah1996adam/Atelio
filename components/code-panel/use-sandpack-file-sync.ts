"use client";

import { useEffect, useRef } from "react";
import { useSandpack } from "@codesandbox/sandpack-react";
import type { FileData } from "@/types/worksapce";

type SandpackInstance = ReturnType<typeof useSandpack>["sandpack"];
type FileEdits = Record<string, string>;

interface FileSyncOptions {
  sandpack: SandpackInstance;
  fileData: FileData | null;
  /** Called whenever the user edits a file in the built-in editor. */
  onUserEdit: (edits: FileEdits) => void;
}

function readCode(file: unknown): string {
  if (typeof file === "string") return file;
  if (file && typeof file === "object" && "code" in file) {
    return (file as { code: string }).code;
  }
  return "";
}

/**
 * Bridges the Sandpack files with the workspace `fileData`:
 *
 *  - AI / external updates (fileData changed) are pushed into Sandpack with
 *    `updateFile()`, which recompiles the preview in place — no remount.
 *  - Manual edits from the code editor flow back up so they survive tab
 *    switches, exports, saving and follow-up prompts to the AI.
 */
export function useSandpackFileSync({
  sandpack,
  fileData,
  onUserEdit,
}: FileSyncOptions) {
  const syncedRef = useRef<Record<string, string>>({});
  const initializedRef = useRef(false);

  // Pull: editor -> workspace state
  useEffect(() => {
    const currentFiles = sandpack.files;

    if (!initializedRef.current) {
      for (const [path, file] of Object.entries(currentFiles)) {
        syncedRef.current[path] = readCode(file);
      }
      initializedRef.current = true;
      return;
    }

    const edits: FileEdits = {};
    for (const [path, file] of Object.entries(currentFiles)) {
      const code = readCode(file);
      if (syncedRef.current[path] !== code) {
        syncedRef.current[path] = code;
        edits[path] = code;
      }
    }

    if (Object.keys(edits).length > 0) onUserEdit(edits);
  }, [sandpack.files, onUserEdit]);

  // Push: workspace state -> editor + live preview
  useEffect(() => {
    if (!fileData?.files) return;

    for (const [path, { code }] of Object.entries(fileData.files)) {
      if (syncedRef.current[path] === code) continue;
      syncedRef.current[path] = code;
      sandpack.updateFile(path, code);
    }
  }, [fileData?.files, sandpack]);
}
