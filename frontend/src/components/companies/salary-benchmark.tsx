"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IndianRupee } from "lucide-react";
import type { SalaryInsight } from "@/types/company";

interface SalaryBenchmarkProps {
  insights: SalaryInsight[];
}

export function SalaryBenchmark({ insights }: SalaryBenchmarkProps) {
  if (insights.length === 0) {
    return (
      <Card className="rounded-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Salary Benchmarks</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center py-8 text-center">
            <IndianRupee className="h-8 w-8 text-muted-foreground/40" />
            <p className="mt-3 text-sm text-muted-foreground">
              No salary data available yet.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Find max salary for bar scaling
  const maxLpa = Math.max(
    ...insights.map((i) => Number(i.max_lpa || i.median_lpa || 0))
  );

  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Salary Benchmarks (LPA)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {insights.map((insight, index) => {
          const min = Number(insight.min_lpa || 0);
          const max = Number(insight.max_lpa || 0);
          const median = Number(insight.median_lpa || 0);
          const barWidth = maxLpa > 0 ? (max / maxLpa) * 100 : 0;
          const barStart = maxLpa > 0 ? (min / maxLpa) * 100 : 0;

          return (
            <div key={index} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium truncate">
                  {insight.role}
                </span>
                <span className="text-xs text-muted-foreground shrink-0 ml-2">
                  {insight.sample_size > 0 && `${insight.sample_size} reports`}
                </span>
              </div>

              {/* Salary bar */}
              <div className="relative h-6 rounded-lg bg-muted/50">
                <div
                  className="absolute top-0 h-full rounded-lg bg-primary/15"
                  style={{
                    left: `${barStart}%`,
                    width: `${barWidth - barStart}%`,
                  }}
                />
                {median > 0 && (
                  <div
                    className="absolute top-0 h-full w-0.5 bg-primary"
                    style={{ left: `${(median / maxLpa) * 100}%` }}
                  />
                )}
              </div>

              {/* Labels */}
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  {min > 0 ? `₹${formatLpa(min)}` : "-"}
                </span>
                {median > 0 && (
                  <span className="font-medium text-foreground">
                    Median: ₹{formatLpa(median)} LPA
                  </span>
                )}
                <span>
                  {max > 0 ? `₹${formatLpa(max)}` : "-"}
                </span>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function formatLpa(value: number): string {
  if (value >= 100) {
    return `${(value / 100).toFixed(1)} Cr`;
  }
  return String(value);
}
