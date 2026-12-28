"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  /** Pixel size of the square mark. */
  size?: number;
  /** Hide the "Atelio" wordmark and render the mark alone. */
  markOnly?: boolean;
  className?: string;
  wordmarkClassName?: string;
}

/**
 * Atelio identity.
 *
 * The mark is an "A" (the app you forge) caught inside an orbit — the single
 * prompt that spins it into existence. It shares the site palette: deep navy
 * glass, azure→sky gradient stroke, and one bright apex spark.
 */
export function Logo({
  size = 32,
  markOnly = false,
  className,
  wordmarkClassName,
}: LogoProps) {
  const id = useId().replace(/:/g, "");
  const bgId = `atelio-bg-${id}`;
  const strokeId = `atelio-stroke-${id}`;
  const orbitId = `atelio-orbit-${id}`;
  const clipId = `atelio-clip-${id}`;

  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient
            id={bgId}
            x1="8"
            y1="4"
            x2="58"
            y2="62"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#111827" />
            <stop offset="1" stopColor="#05070C" />
          </linearGradient>
          <linearGradient
            id={strokeId}
            x1="18"
            y1="46"
            x2="46"
            y2="18"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#1D4ED8" />
            <stop offset="0.5" stopColor="#3B82F6" />
            <stop offset="1" stopColor="#7DD3FC" />
          </linearGradient>
          <linearGradient
            id={orbitId}
            x1="6"
            y1="20"
            x2="58"
            y2="44"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0" stopColor="#38BDF8" stopOpacity="0.15" />
            <stop offset="0.5" stopColor="#7DD3FC" stopOpacity="0.7" />
            <stop offset="1" stopColor="#38BDF8" stopOpacity="0.15" />
          </linearGradient>
          <clipPath id={clipId}>
            <rect x="4" y="4" width="56" height="56" rx="17" />
          </clipPath>
        </defs>

        <rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="17"
          fill={`url(#${bgId})`}
        />
        <rect
          x="4.5"
          y="4.5"
          width="55"
          height="55"
          rx="16.5"
          stroke="#ffffff"
          strokeOpacity="0.1"
        />

        <g clipPath={`url(#${clipId})`}>
          <ellipse
            cx="32"
            cy="31"
            rx="27"
            ry="9"
            transform="rotate(-24 32 31)"
            stroke={`url(#${orbitId})`}
            strokeWidth="1.6"
          />
        </g>

        <path
          d="M19 47.5 L32 16.5 L45 47.5"
          stroke={`url(#${strokeId})`}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M25.6 38 H38.4"
          stroke="#E5E7EB"
          strokeOpacity="0.9"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="32" cy="16.5" r="2.6" fill="#BAE6FD" />
      </svg>

      {!markOnly && (
        <span
          className={cn(
            "font-serif text-[20px] leading-none tracking-[-0.02em] text-white/95",
            wordmarkClassName,
          )}
        >
          Atelio
        </span>
      )}
    </span>
  );
}
