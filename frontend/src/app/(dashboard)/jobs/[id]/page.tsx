"use client";

import { use } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SalaryDisplay } from "@/components/jobs/salary-display";
import { MatchScore } from "@/components/jobs/match-score";
import { ATSScoreCard } from "@/components/jobs/ats-score";
import { HiringProbabilityCard } from "@/components/jobs/hiring-probability";
import { useJob, useJobMatchScore } from "@/hooks/use-jobs";
import { ReferralDiscoveryPanel } from "@/components/referrals/referral-discovery-panel";
import {
  formatExperience,
  formatTimeAgo,
  getSourceInfo,
} from "@/lib/utils";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Clock,
  ExternalLink,
  GraduationCap,
  MapPin,
  Share2,
  Wifi,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";

function JobDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-5 w-24" />
      <div className="space-y-3">
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-5 w-48" />
        <div className="flex gap-4">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-5 w-20" />
        </div>
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-11 w-40" />
        <Skeleton className="h-11 w-44" />
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export default function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: job, isLoading, error } = useJob(id);
  const { data: matchedJob } = useJobMatchScore(id);

  if (isLoading) {
    return (
      <div className="max-w-4xl">
        <JobDetailSkeleton />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <Briefcase className="h-7 w-7 text-muted-foreground" />
        </div>
        <h3 className="mt-4 text-lg font-semibold">Job not found</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          This job may have been removed or is no longer active.
        </p>
        <Link
          href="/jobs"
          className={buttonVariants({
            variant: "outline",
            className: "mt-4",
          })}
        >
          Back to Jobs
        </Link>
      </div>
    );
  }

  const experience = formatExperience(job.experience_min, job.experience_max);
  const sourceInfo = getSourceInfo(job.source);

  const whatsappText = encodeURIComponent(
    `Check out this job: ${job.title} at ${job.company_name}${job.source_url ? `\n${job.source_url}` : ""}`
  );
  const whatsappUrl = `https://api.whatsapp.com/send?text=${whatsappText}`;

  return (
    <div className="max-w-4xl space-y-6">
      {/* Back link */}
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Jobs
      </Link>

      {/* Header card */}
      <div className="rounded-xl border bg-card p-5 sm:p-6">
        <div className="flex items-start gap-4">
          {/* Company avatar */}
          <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground font-bold text-xl">
            {job.company_name.charAt(0).toUpperCase()}
          </div>

          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {job.title}
            </h1>
            <p className="mt-1 text-base text-muted-foreground flex items-center gap-1.5">
              <Building2 className="h-4 w-4 shrink-0" />
              {job.company_name}
            </p>

            {/* Key details */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <SalaryDisplay
                minLpa={job.salary_min_lpa}
                maxLpa={job.salary_max_lpa}
              />

              {job.location && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  {job.location}
                </span>
              )}

              {experience && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Briefcase className="h-4 w-4" />
                  {experience}
                </span>
              )}

              {job.is_remote && (
                <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                  <Wifi className="h-4 w-4" />
                  Remote
                </span>
              )}

              {job.posted_at && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  {formatTimeAgo(job.posted_at)}
                </span>
              )}

              <span className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${sourceInfo.dotColor}`} />
                <span className="text-muted-foreground">{sourceInfo.label}</span>
              </span>
            </div>

            {/* Action buttons */}
            <div className="mt-5 flex flex-wrap gap-2">
              {job.source_url && (
                <a
                  href={job.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ className: "h-10 shadow-sm" })}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Apply on {sourceInfo.label}
                </a>
              )}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline", className: "h-10" })}
              >
                <Share2 className="h-4 w-4 mr-2" />
                Share via WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Skills */}
      {job.skills_required.length > 0 && (
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Skills Required</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {job.skills_required.map((skill) => (
                <Badge key={skill} variant="secondary" className="rounded-full">
                  {skill}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Match Score */}
      {matchedJob && (
        <Card className="rounded-xl overflow-hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Your Match</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-start gap-5">
              <MatchScore
                score={matchedJob.match_score}
                details={matchedJob.match_details}
                size="lg"
              />
              <div className="flex-1 space-y-2">
                {matchedJob.match_details?.strengths.map((s, i) => (
                  <p
                    key={i}
                    className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400"
                  >
                    <CheckCircle className="h-4 w-4 shrink-0" />
                    {s}
                  </p>
                ))}
                {matchedJob.match_details?.gaps.map((g, i) => (
                  <p
                    key={i}
                    className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {g}
                  </p>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Hiring Probability */}
      <HiringProbabilityCard jobId={id} />

      {/* ATS Score */}
      <ATSScoreCard jobId={id} />

      {/* Description */}
      {job.description && (
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Job Description</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap leading-relaxed">
              {job.description}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Requirements */}
      {job.requirements.length > 0 && (
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Requirements</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {job.requirements.map((req, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/50" />
                  {req}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* CTC Breakup */}
      {job.ctc_breakup && Object.keys(job.ctc_breakup).length > 0 && (
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">CTC Breakup</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              {Object.entries(job.ctc_breakup).map(([key, value]) => (
                <div key={key} className="rounded-lg bg-muted/50 p-3">
                  <p className="text-xs text-muted-foreground capitalize">
                    {key.replace(/_/g, " ")}
                  </p>
                  <p className="mt-1 font-semibold">
                    ₹
                    {typeof value === "number"
                      ? value.toLocaleString("en-IN")
                      : value}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Interview Prep CTA */}
      <Card className="rounded-xl">
        <CardContent className="flex items-center justify-between gap-4 py-4">
          <div>
            <p className="text-sm font-medium">
              Preparing for an interview at {job.company_name}?
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Get company-specific interview tips from the AI career coach
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Link
              href={`/companies/${(job.company_normalized || job.company_name).toLowerCase().replace(/\s+/g, "-")}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Building2 className="h-3.5 w-3.5 mr-1.5" />
              Company Insights
            </Link>
            <Link
              href={`/coach?context=interview_prep&company=${(job.company_normalized || job.company_name).toLowerCase().replace(/\s+/g, "-")}&job_id=${id}`}
              className={buttonVariants({ size: "sm" })}
            >
              <GraduationCap className="h-3.5 w-3.5 mr-1.5" />
              Prep with Coach
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Referral Paths */}
      <ReferralDiscoveryPanel
        jobId={id}
        companyName={job.company_name}
        compact
      />
    </div>
  );
}

