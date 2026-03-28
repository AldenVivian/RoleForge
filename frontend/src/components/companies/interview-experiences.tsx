"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, MessageSquare } from "lucide-react";
import type { InterviewExperience } from "@/types/company";

interface InterviewExperiencesProps {
  experiences: InterviewExperience[];
}

const difficultyColors: Record<string, string> = {
  Easy: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  Medium: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  Hard: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

const outcomeColors: Record<string, string> = {
  Accepted: "text-green-600 dark:text-green-400",
  "Got Offer": "text-green-600 dark:text-green-400",
  Rejected: "text-red-600 dark:text-red-400",
  "No Offer": "text-red-600 dark:text-red-400",
};

export function InterviewExperiences({
  experiences,
}: InterviewExperiencesProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  if (experiences.length === 0) {
    return (
      <Card className="rounded-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Interview Experiences</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center py-8 text-center">
            <MessageSquare className="h-8 w-8 text-muted-foreground/40" />
            <p className="mt-3 text-sm text-muted-foreground">
              No interview experiences available yet.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          Interview Experiences ({experiences.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {experiences.map((exp, index) => {
          const isExpanded = expandedIndex === index;

          return (
            <div
              key={index}
              className="rounded-lg border border-border/50 bg-muted/20 p-3.5"
            >
              <button
                onClick={() =>
                  setExpandedIndex(isExpanded ? null : index)
                }
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-medium truncate">
                    {exp.role}
                  </span>
                  {exp.difficulty && (
                    <Badge
                      variant="secondary"
                      className={`shrink-0 rounded-full text-[10px] ${difficultyColors[exp.difficulty] || ""}`}
                    >
                      {exp.difficulty}
                    </Badge>
                  )}
                  {exp.outcome && (
                    <span
                      className={`shrink-0 text-xs font-medium ${outcomeColors[exp.outcome] || "text-muted-foreground"}`}
                    >
                      {exp.outcome}
                    </span>
                  )}
                </div>
                {isExpanded ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </button>

              {isExpanded && (
                <div className="mt-3 space-y-2.5">
                  {exp.experience && (
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {exp.experience}
                    </p>
                  )}

                  {exp.questions.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-1.5">
                        Questions asked:
                      </p>
                      <ul className="space-y-1">
                        {exp.questions.map((q, qi) => (
                          <li
                            key={qi}
                            className="flex items-start gap-2 text-sm"
                          >
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/50" />
                            {q}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {exp.date && (
                    <p className="text-[11px] text-muted-foreground/60">
                      {exp.date}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
