"use client";

import Link from "next/link";
import { usePrioritizedJobs } from "@/hooks/use-jobs";
import { HiringProbabilityBadge } from "@/components/jobs/hiring-probability";
import { SalaryDisplay } from "@/components/jobs/salary-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  Building2,
  MapPin,
  Wifi,
  ArrowRight,
  Zap,
  Users,
} from "lucide-react";

const referralTierLabel: Record<string, string> = {
  hot: "Hot referral",
  warm: "Warm referral",
  cool: "Cool referral",
};

const referralTierColor: Record<string, string> = {
  hot: "text-green-600 dark:text-green-400",
  warm: "text-amber-600 dark:text-amber-400",
  cool: "text-gray-500 dark:text-gray-400",
};

export function PrioritizedJobsSection() {
  const { data, isLoading } = usePrioritizedJobs(5);

  if (isLoading) {
    return (
      <Card className="rounded-2xl card-shadow border-border/30">
        <CardHeader>
          <Skeleton className="h-5 w-52" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </CardContent>
      </Card>
    );
  }

  const jobs = data?.items ?? [];

  if (jobs.length === 0) {
    return null;
  }

  return (
    <Card className="rounded-2xl card-shadow border-border/30">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10">
            <Zap className="h-4 w-4 text-amber-500" />
          </div>
          <div>
            <CardTitle className="text-base">Focus on These Jobs</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Highest probability of landing an interview
            </p>
          </div>
        </div>
        <Link
          href="/jobs"
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "text-xs gap-1"
          )}
        >
          View all
          <ArrowRight className="h-3 w-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-2">
        {jobs.map((job, index) => (
          <Link
            key={job.id}
            href={`/jobs/${job.id}`}
            className="group flex items-center gap-3 rounded-xl border border-border/30 p-3 transition-all duration-200 hover:bg-muted/30 hover:border-border/50"
          >
            {/* Rank number */}
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
              {index + 1}
            </div>

            <HiringProbabilityBadge
              score={job.hiring_probability}
              signals={job.probability_signals}
              referralTier={job.referral_tier}
              size="sm"
            />

            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                {job.title}
              </p>
              <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                <Building2 className="h-3 w-3 shrink-0" />
                {job.company_name}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <SalaryDisplay
                  minLpa={job.salary_min_lpa}
                  maxLpa={job.salary_max_lpa}
                  className="text-xs"
                />
                {job.location && (
                  <span className="flex items-center gap-0.5">
                    <MapPin className="h-3 w-3" />
                    {job.location}
                  </span>
                )}
                {job.is_remote && (
                  <span className="flex items-center gap-0.5 text-green-600 dark:text-green-400">
                    <Wifi className="h-3 w-3" />
                    Remote
                  </span>
                )}
                {job.referral_tier && job.referral_tier !== "none" && (
                  <span
                    className={cn(
                      "flex items-center gap-0.5",
                      referralTierColor[job.referral_tier]
                    )}
                  >
                    <Users className="h-3 w-3" />
                    {referralTierLabel[job.referral_tier]}
                  </span>
                )}
              </div>
            </div>

            {/* Recommendation snippet */}
            {job.probability_recommendation && (
              <p className="hidden lg:block text-[10px] text-primary/80 max-w-[180px] leading-snug shrink-0">
                {job.probability_recommendation}
              </p>
            )}

            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/30 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
