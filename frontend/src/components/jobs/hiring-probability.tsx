"use client";

import { cn } from "@/lib/utils";
import type { HiringProbability, ProbabilitySignals } from "@/types/job";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { useHiringProbability } from "@/hooks/use-jobs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, Users, Building2, BarChart3, Zap } from "lucide-react";

function getProbabilityColor(score: number) {
  if (score >= 70)
    return {
      ring: "text-green-500",
      bg: "bg-green-500/10",
      label: "text-green-600 dark:text-green-400",
      tier: "High",
    };
  if (score >= 45)
    return {
      ring: "text-amber-500",
      bg: "bg-amber-500/10",
      label: "text-amber-600 dark:text-amber-400",
      tier: "Moderate",
    };
  return {
    ring: "text-red-400",
    bg: "bg-red-400/10",
    label: "text-red-500 dark:text-red-400",
    tier: "Low",
  };
}

const tierColors: Record<string, string> = {
  hot: "text-green-600 dark:text-green-400",
  warm: "text-amber-600 dark:text-amber-400",
  cool: "text-gray-500 dark:text-gray-400",
  none: "text-gray-400 dark:text-gray-500",
};

interface HiringProbabilityBadgeProps {
  score: number;
  signals?: ProbabilitySignals | null;
  referralTier?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function HiringProbabilityBadge({
  score,
  signals,
  referralTier,
  size = "md",
  className,
}: HiringProbabilityBadgeProps) {
  const color = getProbabilityColor(score);

  const sizes = {
    sm: { outer: "h-9 w-9", text: "text-xs", strokeWidth: 3 },
    md: { outer: "h-12 w-12", text: "text-sm font-semibold", strokeWidth: 3 },
    lg: { outer: "h-16 w-16", text: "text-base font-bold", strokeWidth: 4 },
  };
  const s = sizes[size];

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

  if (!signals) return badge;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger className="cursor-default">{badge}</TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          <div className="space-y-1.5 text-xs">
            <p className="font-medium">
              {color.tier} chance of interview
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <span className="text-background/70">Match</span>
              <span>{signals.match_score}%</span>
              <span className="text-background/70">Referral</span>
              <span>
                {signals.referral_warmth}%
                {referralTier && referralTier !== "none" && (
                  <span className={cn("ml-1", tierColors[referralTier])}>
                    ({referralTier})
                  </span>
                )}
              </span>
              <span className="text-background/70">Company</span>
              <span>{signals.company_responsiveness}%</span>
              <span className="text-background/70">Competition</span>
              <span>{signals.role_competitiveness}%</span>
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Full hiring probability card for the job detail page.
 * Fetches data itself — just pass the jobId.
 */
export function HiringProbabilityCard({ jobId }: { jobId: string }) {
  const { data, isLoading } = useHiringProbability(jobId);

  if (isLoading) {
    return (
      <Card className="rounded-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Hiring Probability</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-5">
            <Skeleton className="h-16 w-16 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-64" />
              <Skeleton className="h-4 w-40" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const color = getProbabilityColor(data.probability);

  return (
    <Card className="rounded-xl overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          Hiring Probability
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-start gap-5">
          <HiringProbabilityBadge
            score={data.probability}
            signals={data.signals}
            referralTier={data.referral_tier}
            size="lg"
          />
          <div className="flex-1 space-y-3">
            <p className={cn("text-sm font-medium", color.label)}>
              {data.summary}
            </p>

            {/* Signal bars */}
            <div className="space-y-2">
              <SignalBar
                icon={TrendingUp}
                label="Profile Match"
                value={data.signals.match_score}
                weight="40%"
              />
              <SignalBar
                icon={Users}
                label="Referral Warmth"
                value={data.signals.referral_warmth}
                weight="30%"
                suffix={
                  data.referral_tier !== "none"
                    ? ` (${data.referral_tier})`
                    : ""
                }
              />
              <SignalBar
                icon={Building2}
                label="Company Response"
                value={data.signals.company_responsiveness}
                weight="20%"
              />
              <SignalBar
                icon={BarChart3}
                label="Low Competition"
                value={data.signals.role_competitiveness}
                weight="10%"
              />
            </div>

            {/* Recommendation */}
            {data.recommendation && (
              <div className="rounded-lg bg-primary/5 border border-primary/10 px-3 py-2">
                <p className="text-xs text-primary font-medium">
                  {data.recommendation}
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SignalBar({
  icon: Icon,
  label,
  value,
  weight,
  suffix = "",
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  weight: string;
  suffix?: string;
}) {
  const barColor =
    value >= 70
      ? "bg-green-500"
      : value >= 45
        ? "bg-amber-500"
        : "bg-red-400";

  return (
    <div className="flex items-center gap-2">
      <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between text-xs mb-0.5">
          <span className="text-muted-foreground truncate">
            {label}
            {suffix}
          </span>
          <span className="font-medium ml-2 shrink-0">
            {value}%{" "}
            <span className="text-muted-foreground/50 font-normal">
              ({weight})
            </span>
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-muted/50">
          <div
            className={cn("h-full rounded-full transition-all duration-500", barColor)}
            style={{ width: `${value}%` }}
          />
        </div>
      </div>
    </div>
  );
}
