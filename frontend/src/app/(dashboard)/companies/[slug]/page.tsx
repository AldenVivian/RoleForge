"use client";

import { use } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { InterviewExperiences } from "@/components/companies/interview-experiences";
import { SalaryBenchmark } from "@/components/companies/salary-benchmark";
import { JobCard } from "@/components/jobs/job-card";
import { useCompanyInsights, useCompanyJobs } from "@/hooks/use-companies";
import {
  ArrowLeft,
  Building2,
  ExternalLink,
  GraduationCap,
  MessageSquare,
  Star,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Users,
} from "lucide-react";

function CompanyDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-5 w-24" />
      <div className="space-y-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-5 w-48" />
        <div className="flex gap-4">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-32" />
        </div>
      </div>
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export default function CompanyDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { data: company, isLoading, error } = useCompanyInsights(slug);
  const { data: jobsData } = useCompanyJobs(slug, 0);

  if (isLoading) {
    return (
      <div className="max-w-4xl">
        <CompanyDetailSkeleton />
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <Building2 className="h-7 w-7 text-muted-foreground" />
        </div>
        <h3 className="mt-4 text-lg font-semibold">Company not found</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          This company may not be in our database yet.
        </p>
        <Link
          href="/companies"
          className={buttonVariants({
            variant: "outline",
            className: "mt-4",
          })}
        >
          Back to Companies
        </Link>
      </div>
    );
  }

  const jobs = jobsData?.items ?? [];

  return (
    <div className="max-w-4xl space-y-6">
      {/* Back link */}
      <Link
        href="/companies"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Companies
      </Link>

      {/* Header */}
      <div className="rounded-xl border bg-card p-5 sm:p-6">
        <div className="flex items-start gap-4">
          {/* Company avatar */}
          <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground font-bold text-xl">
            {company.name.charAt(0).toUpperCase()}
          </div>

          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {company.name}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {company.glassdoor_rating != null && (
                <span className="flex items-center gap-1">
                  <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                  <span className="font-semibold">
                    {Number(company.glassdoor_rating).toFixed(1)}
                  </span>
                  <span className="text-muted-foreground">Glassdoor</span>
                </span>
              )}

              {company.industry && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Building2 className="h-4 w-4" />
                  {company.industry}
                </span>
              )}

              {company.employee_count_range && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Users className="h-4 w-4" />
                  {company.employee_count_range}
                </span>
              )}

              {company.hiring_activity && (
                <Badge
                  variant={
                    company.hiring_activity === "high" ? "default" : "secondary"
                  }
                  className="rounded-full"
                >
                  <TrendingUp className="h-3 w-3 mr-1" />
                  {company.hiring_activity === "high"
                    ? "Actively hiring"
                    : company.hiring_activity === "medium"
                      ? "Moderate hiring"
                      : "Limited hiring"}
                </Badge>
              )}
            </div>

            {/* Action buttons */}
            <div className="mt-4 flex flex-wrap gap-2">
              {company.glassdoor_url && (
                <a
                  href={company.glassdoor_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                  })}
                >
                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                  View on Glassdoor
                </a>
              )}
              <Link
                href={`/coach?context=interview_prep&company=${slug}`}
                className={buttonVariants({ size: "sm" })}
              >
                <GraduationCap className="h-3.5 w-3.5 mr-1.5" />
                Prepare for Interview
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Pros & Cons */}
      {(company.pros.length > 0 || company.cons.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {company.pros.length > 0 && (
            <Card className="rounded-xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ThumbsUp className="h-4 w-4 text-green-600" />
                  Pros
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {company.pros.map((pro, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-sm leading-relaxed"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-green-500" />
                      {pro}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {company.cons.length > 0 && (
            <Card className="rounded-xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ThumbsDown className="h-4 w-4 text-red-600" />
                  Cons
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {company.cons.map((con, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-sm leading-relaxed"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
                      {con}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Interview Experiences */}
      <InterviewExperiences experiences={company.interview_experiences} />

      {/* Salary Benchmarks */}
      <SalaryBenchmark insights={company.salary_insights} />

      {/* Open Positions */}
      {jobs.length > 0 && (
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Open Positions ({jobsData?.total ?? jobs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {jobs.slice(0, 5).map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
            {(jobsData?.total ?? 0) > 5 && (
              <Link
                href={`/jobs?search=${encodeURIComponent(company.name)}`}
                className={buttonVariants({
                  variant: "outline",
                  className: "w-full mt-2",
                })}
              >
                View all {jobsData?.total} positions
              </Link>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
