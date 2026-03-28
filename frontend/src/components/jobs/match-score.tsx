"use client";

import { cn } from "@/lib/utils";
import type { MatchDetails } from "@/types/job";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface MatchScoreProps {
  score: number;
  details?: MatchDetails | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

function getScoreColor(score: number) {
  if (score >= 80) return { ring: "text-green-500", bg: "bg-green-500/10", label: "text-green-600 dark:text-green-400" };
  if (score >= 60) return { ring: "text-amber-500", bg: "bg-amber-500/10", label: "text-amber-600 dark:text-amber-400" };
  return { ring: "text-red-400", bg: "bg-red-400/10", label: "text-red-500 dark:text-red-400" };
}

const sizes = {
  sm: { outer: "h-9 w-9", text: "text-xs", strokeWidth: 3 },
  md: { outer: "h-12 w-12", text: "text-sm font-semibold", strokeWidth: 3 },
  lg: { outer: "h-16 w-16", text: "text-base font-bold", strokeWidth: 4 },
};

export function MatchScore({ score, details, size = "md", className }: MatchScoreProps) {
  const color = getScoreColor(score);
  const s = sizes[size];

  // SVG circular progress
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const badge = (
    <div
      className={cn(
        "relative inline-flex items-center justify-center rounded-full",
        color.bg,
        s.outer,
        className
      )}
    >
      <svg className="absolute inset-0" viewBox="0 0 40 40">
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={s.strokeWidth}
          className="text-muted/30"
        />
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={s.strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={cn(color.ring, "transition-all duration-500")}
          transform="rotate(-90 20 20)"
        />
      </svg>
      <span className={cn(s.text, color.label)}>{score}%</span>
    </div>
  );

  if (!details) return badge;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger className="cursor-default">{badge}</TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          <div className="space-y-1.5 text-xs">
            <p className="font-medium">Match Breakdown</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <span className="text-background/70">Skills</span>
              <span>{details.category_scores.skills}%</span>
              <span className="text-background/70">Experience</span>
              <span>{details.category_scores.experience}%</span>
              <span className="text-background/70">Location</span>
              <span>{details.category_scores.location}%</span>
              <span className="text-background/70">Salary</span>
              <span>{details.category_scores.salary}%</span>
            </div>
            {details.summary && (
              <p className="text-background/70 pt-1 border-t border-background/20">
                {details.summary}
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
