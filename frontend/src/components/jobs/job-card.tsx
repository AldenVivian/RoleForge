"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { SalaryDisplay } from "@/components/jobs/salary-display";
import {
  cn,
  formatExperience,
  formatTimeAgo,
  getFreshnessBadge,
  getSourceInfo,
} from "@/lib/utils";
import type { Job, MatchDetails } from "@/types/job";
import { MatchScore } from "@/components/jobs/match-score";
import {
  MapPin,
  Briefcase,
  Clock,
  Wifi,
  Building2,
  Bookmark,
  ArrowUpRight,
  Users,
} from "lucide-react";

interface JobCardProps {
  job: Job;
  matchScore?: number;
  matchDetails?: MatchDetails | null;
}

export function JobCard({ job, matchScore, matchDetails }: JobCardProps) {
  const freshness = getFreshnessBadge(job.posted_at);
  const sourceInfo = getSourceInfo(job.source);
  const experience = formatExperience(job.experience_min, job.experience_max);
  const isFresherFriendly =
    job.experience_min == null || job.experience_min <= 1;

  return (
    <Link href={`/jobs/${job.id}`} className="block group">
      <div className="relative rounded-2xl border border-border/30 bg-card p-4 card-shadow transition-all duration-200 hover:border-border/50 hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2">
        {/* Top row: Company + Title */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {/* Company initial avatar */}
            <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground font-bold text-[13px]">
              {job.company_name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 className="text-[14px] font-semibold leading-snug truncate group-hover:text-primary transition-colors duration-150">
                  {job.title}
                </h3>
                {freshness && (
                  <Badge
                    variant={freshness.variant}
                    className={cn(
                      "text-[9px] font-bold uppercase tracking-wide shrink-0 px-1.5 py-0 rounded-md",
                      freshness.label === "New" &&
                        "bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400 border-green-200/50 dark:border-green-800/50"
                    )}
                  >
                    {freshness.label}
                  </Badge>
                )}
              </div>
              <p className="text-[12px] text-muted-foreground truncate mt-0.5 flex items-center gap-1.5">
                <Building2 className="h-3 w-3 shrink-0 text-muted-foreground/50" />
                {job.company_name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {matchScore != null && (
              <MatchScore score={matchScore} details={matchDetails} size="sm" />
            )}
          </div>
        </div>

        {/* Key details */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px]">
          <SalaryDisplay
            minLpa={job.salary_min_lpa}
            maxLpa={job.salary_max_lpa}
            className="text-[12px]"
          />

          {job.location && (
            <span className="inline-flex items-center gap-1 rounded-md bg-muted/50 px-2 py-0.5 text-muted-foreground">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate max-w-[120px]">{job.location}</span>
            </span>
          )}

          {experience && (
            <span className="inline-flex items-center gap-1 rounded-md bg-muted/50 px-2 py-0.5 text-muted-foreground">
              <Briefcase className="h-3 w-3 shrink-0" />
              {experience}
            </span>
          )}

          {job.is_remote && (
            <span className="inline-flex items-center gap-1 rounded-md bg-green-50 dark:bg-green-950/30 px-2 py-0.5 text-green-600 dark:text-green-400">
              <Wifi className="h-3 w-3 shrink-0" />
              Remote
            </span>
          )}

          {isFresherFriendly && (
            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 text-blue-600 dark:text-blue-400">
              Fresher
            </span>
          )}
        </div>

        {/* Skills */}
        {job.skills_required.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {job.skills_required.slice(0, 4).map((skill) => (
              <Badge
                key={skill}
                variant="outline"
                className="text-[10px] font-medium bg-background/80 border-border/50 rounded-md px-1.5"
              >
                {skill}
              </Badge>
            ))}
            {job.skills_required.length > 4 && (
              <Badge
                variant="outline"
                className="text-[10px] font-medium text-muted-foreground/50 border-dashed rounded-md px-1.5"
              >
                +{job.skills_required.length - 4}
              </Badge>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="mt-2.5 flex items-center justify-between text-[10px] text-muted-foreground/50">
          <div className="flex items-center gap-3">
            {job.posted_at && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatTimeAgo(job.posted_at)}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span className={cn("h-1.5 w-1.5 rounded-full", sourceInfo.dotColor)} />
              {sourceInfo.label}
            </span>
          </div>
          <Bookmark className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-muted-foreground/40" />
        </div>
      </div>
    </Link>
  );
}
