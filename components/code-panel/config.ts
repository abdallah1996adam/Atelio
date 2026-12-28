import type { SandpackFiles } from "@codesandbox/sandpack-react";

export type PanelTab = "preview" | "code" | "split";

/** Shown before the first generation so the preview is never an empty frame. */
export const PLACEHOLDER_FILES: SandpackFiles = {
  "/App.js": {
    code: `export default function App() {
  return (
    <div style={{
      minHeight: "100vh",
      background: "#0b0c11",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "system-ui, sans-serif",
    }}>
      <div style={{ textAlign: "center", color: "rgba(255,255,255,0.32)" }}>
        <div style={{ fontSize: 34, marginBottom: 14 }}>✦</div>
        <p style={{ fontSize: 14, letterSpacing: "0.01em" }}>
          Your app will appear here
        </p>
      </div>
    </div>
  );
}`,
  },
};

/** Packages that are always resolvable inside the Sandpack sandbox. */
export const BASE_DEPENDENCIES: Record<string, string> = {
  "react-is": "latest",
  "react-router-dom": "latest",
  "lucide-react": "latest",
  recharts: "latest",
  "date-fns": "latest",
  "framer-motion": "latest",
  "react-hook-form": "latest",
  "@hookform/resolvers": "latest",
  zod: "latest",
  "@radix-ui/react-dialog": "latest",
  "@radix-ui/react-dropdown-menu": "latest",
  "@radix-ui/react-tabs": "latest",
  "@radix-ui/react-tooltip": "latest",
  "@radix-ui/react-accordion": "latest",
  "@radix-ui/react-select": "latest",
  axios: "latest",
  clsx: "latest",
  "class-variance-authority": "latest",
  "tailwind-merge": "latest",
};

/** Editor theme matched to the Atelio dark studio palette. */
export const atelioSandpackTheme = {
  colors: {
    surface1: "#0c0d12",
    surface2: "#12131a",
    surface3: "#171923",
    disabled: "rgba(255,255,255,0.28)",
    base: "#e5e7eb",
    clickable: "#a5b4fc",
    hover: "rgba(255,255,255,0.92)",
    accent: "#7dd3fc",
    error: "#f87171",
    errorSurface: "#1f1113",
  },
  syntax: {
    plain: "#e5e7eb",
    comment: { color: "#5b6472", fontStyle: "italic" as const },
    keyword: "#7dd3fc",
    tag: "#93c5fd",
    punctuation: "#94a3b8",
    definition: "#f8fafc",
    property: "#bfdbfe",
    static: "#a5b4fc",
    string: "#86efac",
  },
  font: {
    body: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif",
    mono: "var(--font-geist-mono), ui-monospace, SFMono-Regular, monospace",
    size: "12.5px",
    lineHeight: "1.6",
  },
};
