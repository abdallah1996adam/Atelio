"use client";

import { useEffect, useState } from "react";

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}m ${remaining.toString().padStart(2, "0")}s`;
}

export function ElapsedTimer({ startedAt }: { startedAt: number | null }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (startedAt === null) return;

    const update = () =>
      setElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));

    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [startedAt]);

  if (startedAt === null) return null;

  return (
    <p className="text-xs text-white/30 tabular-nums">
      {formatElapsed(elapsed)} elapsed
    </p>
  );
}
