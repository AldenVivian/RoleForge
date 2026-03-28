"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { WarmthResult } from "@/types/referral";

const tierConfig = {
  hot: {
    bg: "bg-green-100 dark:bg-green-900/30",
    text: "text-green-700 dark:text-green-400",
    ring: "ring-green-500/20",
    label: "Hot",
  },
  warm: {
    bg: "bg-amber-100 dark:bg-amber-900/30",
    text: "text-amber-700 dark:text-amber-400",
    ring: "ring-amber-500/20",
    label: "Warm",
  },
  cool: {
    bg: "bg-gray-100 dark:bg-gray-800/50",
    text: "text-gray-600 dark:text-gray-400",
    ring: "ring-gray-500/20",
    label: "Cool",
  },
};

/** Animate a number from 0 to `target` on first view, respecting prefers-reduced-motion. */
function useCountUp(
  target: number,
  elementRef: React.RefObject<HTMLElement | null>,
  durationMs: number = 600,
): number {
  const [value, setValue] = useState(0);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current) return;

    // Respect prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) {
      setValue(target);
      hasAnimated.current = true;
      return;
    }

    // Use IntersectionObserver to trigger only when visible
    const el = elementRef.current;
    if (!el) {
      setValue(target);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated.current) {
          hasAnimated.current = true;
          observer.disconnect();

          const start = performance.now();
          const step = (now: number) => {
            const elapsed = now - start;
            const progress = Math.min(elapsed / durationMs, 1);
            // Ease out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            setValue(Math.round(eased * target));
            if (progress < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [target, durationMs, elementRef]);

  return value;
}

interface WarmthScoreBadgeProps {
  warmth: WarmthResult;
  size?: "sm" | "md";
  showLabel?: boolean;
}

export function WarmthScoreBadge({
  warmth,
  size = "md",
  showLabel = true,
}: WarmthScoreBadgeProps) {
  const config = tierConfig[warmth.tier] || tierConfig.cool;
  const targetScore = Math.round(Number(warmth.score));
  const observerRef = useRef<HTMLDivElement>(null);
  const displayScore = useCountUp(targetScore, observerRef);

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          render={
            <div
              ref={observerRef}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full ring-1 cursor-default",
                config.bg,
                config.ring,
                size === "sm" ? "px-2 py-0.5" : "px-2.5 py-1"
              )}
            />
          }
        >
          <div
            className={cn(
              "flex items-center justify-center rounded-full font-bold",
              config.text,
              size === "sm" ? "h-5 w-5 text-[10px]" : "h-6 w-6 text-xs"
            )}
          >
            {displayScore}
          </div>
          {showLabel && (
            <span
              className={cn(
                "font-medium",
                config.text,
                size === "sm" ? "text-[10px]" : "text-xs"
              )}
            >
              {config.label}
            </span>
          )}
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          <p className="text-xs font-semibold mb-1.5">
            Warmth Score: {targetScore}/100 ({config.label})
          </p>
          {warmth.factors.length > 0 && (
            <ul className="space-y-0.5">
              {warmth.factors.map((f) => (
                <li
                  key={f.key}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <span>{f.label}</span>
                  <span className="font-medium text-primary">+{f.points}</span>
                </li>
              ))}
            </ul>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
