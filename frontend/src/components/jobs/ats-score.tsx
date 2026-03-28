"use client";

import { useATSScore } from "@/hooks/use-jobs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle, FileCheck } from "lucide-react";

interface ATSScoreProps {
  jobId: string;
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  const color =
    score >= 80
      ? "bg-green-500"
      : score >= 60
        ? "bg-amber-500"
        : "bg-red-400";

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">{score}%</span>
      </div>
      <div className="h-2 rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all duration-500", color)}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const styles = {
    high: "bg-red-500/10 text-red-700 dark:text-red-400",
    medium: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    low: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        styles[priority as keyof typeof styles] || styles.low
      )}
    >
      {priority}
    </span>
  );
}

export function ATSScoreCard({ jobId }: ATSScoreProps) {
  const { data: ats, isLoading, error } = useATSScore(jobId);

  if (isLoading) {
    return (
      <Card className="rounded-xl">
        <CardHeader>
          <Skeleton className="h-5 w-40" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-10 w-24" />
          <Skeleton className="h-2 w-full rounded-full" />
          <Skeleton className="h-2 w-full rounded-full" />
          <Skeleton className="h-2 w-3/4 rounded-full" />
        </CardContent>
      </Card>
    );
  }

  if (error || !ats) {
    return null;
  }

  const scoreColor =
    ats.ats_score >= 80
      ? "text-green-600 dark:text-green-400"
      : ats.ats_score >= 60
        ? "text-amber-600 dark:text-amber-400"
        : "text-red-500 dark:text-red-400";

  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <FileCheck className="h-4 w-4" />
          </div>
          ATS Score
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Main score */}
        <div className="flex items-baseline gap-1">
          <span className={cn("text-4xl font-bold", scoreColor)}>
            {ats.ats_score}
          </span>
          <span className="text-sm text-muted-foreground">/100</span>
        </div>

        {ats.summary && (
          <p className="text-sm text-muted-foreground leading-relaxed">
            {ats.summary}
          </p>
        )}

        {/* Section scores */}
        <div className="space-y-3">
          <ScoreBar label="Skills Match" score={ats.section_scores.skills_match} />
          <ScoreBar label="Experience" score={ats.section_scores.experience_relevance} />
          <ScoreBar label="Education" score={ats.section_scores.education_fit} />
          <ScoreBar label="Keywords" score={ats.section_scores.keyword_optimization} />
        </div>

        {/* Missing keywords */}
        {ats.missing_keywords.length > 0 && (
          <div className="space-y-2.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <AlertTriangle className="h-3.5 w-3.5" />
              Missing Keywords
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ats.missing_keywords.map((kw) => (
                <Badge
                  key={kw}
                  variant="outline"
                  className="text-xs font-normal rounded-full text-red-600 dark:text-red-400 border-red-200 dark:border-red-800"
                >
                  {kw}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Suggestions */}
        {ats.suggestions.length > 0 && (
          <div className="space-y-2.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              <CheckCircle className="h-3.5 w-3.5" />
              Suggestions
            </p>
            <ul className="space-y-2">
              {ats.suggestions.map((s, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-sm rounded-lg bg-muted/50 p-3"
                >
                  <PriorityBadge priority={s.priority} />
                  <span>{s.action}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
