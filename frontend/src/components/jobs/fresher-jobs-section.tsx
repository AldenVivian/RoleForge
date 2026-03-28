"use client";

import Link from "next/link";
import { useFresherJobs } from "@/hooks/use-jobs";
import { SalaryDisplay } from "@/components/jobs/salary-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatExperience } from "@/lib/utils";
import { Building2, MapPin, Wifi, ArrowRight, GraduationCap } from "lucide-react";

export function FresherJobsSection() {
  const { data, isLoading } = useFresherJobs(0);

  if (isLoading) {
    return (
      <Card className="rounded-2xl card-shadow border-border/30">
        <CardHeader>
          <Skeleton className="h-5 w-40" />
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
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/30">
            <GraduationCap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <CardTitle className="text-base">Fresher Jobs</CardTitle>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Jobs that accept 0-1 years experience
            </p>
          </div>
        </div>
        <Link
          href="/jobs?is_fresher=true"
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
        {jobs.slice(0, 5).map((job) => (
          <Link
            key={job.id}
            href={`/jobs/${job.id}`}
            className="group flex items-center gap-3 rounded-xl border border-border/30 p-3 transition-all duration-200 hover:bg-muted/30 hover:border-border/50"
          >
            <div className="hidden sm:flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground font-bold text-[12px]">
              {job.company_name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                  {job.title}
                </p>
                <Badge
                  variant="outline"
                  className="text-[9px] font-bold uppercase shrink-0 px-1.5 py-0 rounded-md bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border-blue-200/50 dark:border-blue-800/50"
                >
                  Fresher
                </Badge>
              </div>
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
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/30 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
