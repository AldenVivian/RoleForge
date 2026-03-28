"use client";

import { useState, useCallback, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Briefcase, Search, Sparkles } from "lucide-react";
import { JobCard } from "@/components/jobs/job-card";
import {
  JobFiltersSidebar,
  JobFiltersSheet,
  ActiveFilterChips,
} from "@/components/jobs/job-filters";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useJobs } from "@/hooks/use-jobs";
import type { JobFilters } from "@/types/job";

function parseFiltersFromParams(params: URLSearchParams): JobFilters {
  return {
    search: params.get("search") || undefined,
    location: params.get("location") || undefined,
    salary_min_lpa: params.get("salary_min_lpa")
      ? Number(params.get("salary_min_lpa"))
      : undefined,
    salary_max_lpa: params.get("salary_max_lpa")
      ? Number(params.get("salary_max_lpa"))
      : undefined,
    experience_min: params.get("experience_min")
      ? Number(params.get("experience_min"))
      : undefined,
    experience_max: params.get("experience_max")
      ? Number(params.get("experience_max"))
      : undefined,
    is_remote: params.get("is_remote") === "true" ? true : undefined,
    is_fresher: params.get("is_fresher") === "true" ? true : undefined,
  };
}

function filtersToParams(filters: JobFilters): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value != null && value !== "" && value !== false) {
      params.set(key, String(value));
    }
  });
  return params.toString();
}

function JobCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border/50 bg-card p-4 sm:p-5 space-y-3">
      <div className="flex items-start gap-3.5">
        <Skeleton className="hidden sm:block h-11 w-11 rounded-xl" />
        <div className="space-y-2.5 flex-1">
          <Skeleton className="h-5 w-3/4 rounded-lg" />
          <Skeleton className="h-4 w-1/2 rounded-lg" />
        </div>
        <Skeleton className="h-9 w-9 rounded-xl" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-6 w-24 rounded-lg" />
        <Skeleton className="h-6 w-20 rounded-lg" />
        <Skeleton className="h-6 w-16 rounded-lg" />
      </div>
      <div className="flex gap-1.5">
        <Skeleton className="h-5 w-16 rounded-lg" />
        <Skeleton className="h-5 w-20 rounded-lg" />
        <Skeleton className="h-5 w-14 rounded-lg" />
      </div>
    </div>
  );
}

export default function JobsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [page, setPage] = useState(0);
  const filters = useMemo(
    () => parseFiltersFromParams(searchParams),
    [searchParams]
  );

  const setFilters = useCallback(
    (newFilters: JobFilters) => {
      const query = filtersToParams(newFilters);
      router.push(`/jobs${query ? `?${query}` : ""}`, { scroll: false });
      setPage(0);
    },
    [router]
  );

  const { data, isLoading, isFetching } = useJobs(filters, page);
  const jobs = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Jobs
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse and filter job listings from across India
          </p>
        </div>
        <div
          className="hidden lg:flex items-center gap-2 text-sm text-muted-foreground"
          aria-live="polite"
        >
          {isFetching && !isLoading ? (
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              Updating...
            </span>
          ) : (
            <span className="rounded-lg bg-muted/60 px-2.5 py-1 text-[13px] font-medium">
              {total} job{total !== 1 ? "s" : ""} found
            </span>
          )}
        </div>
      </div>

      {/* Active filter chips */}
      <ActiveFilterChips filters={filters} onChange={setFilters} />

      {/* Main layout: sidebar + content */}
      <div className="flex gap-8">
        <JobFiltersSidebar
          filters={filters}
          onChange={setFilters}
          total={total}
        />

        <div className="flex-1 min-w-0">
          {/* Job list */}
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <JobCardSkeleton key={i} />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/50 bg-muted/20 py-20">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5">
                <Search className="h-7 w-7 text-primary/60" />
              </div>
              <h3 className="mt-5 text-lg font-semibold">No jobs found</h3>
              <p className="mt-1.5 max-w-sm text-center text-[13px] text-muted-foreground">
                Try broadening your filters or search with different keywords to
                find more opportunities.
              </p>
              {Object.values(filters).some(
                (v) => v != null && v !== "" && v !== false
              ) && (
                <Button
                  variant="outline"
                  className="mt-5 rounded-xl"
                  onClick={() => setFilters({})}
                >
                  Clear all filters
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {jobs.map((job) => (
                  <JobCard key={job.id} job={job} />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-1.5 mt-8">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </Button>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: Math.min(totalPages, 5) }).map(
                      (_, i) => {
                        const pageNum =
                          totalPages <= 5
                            ? i
                            : page < 3
                              ? i
                              : page > totalPages - 4
                                ? totalPages - 5 + i
                                : page - 2 + i;
                        return (
                          <Button
                            key={pageNum}
                            variant={page === pageNum ? "default" : "ghost"}
                            size="sm"
                            className="h-8 w-8 p-0 rounded-xl"
                            onClick={() => setPage(pageNum)}
                          >
                            {pageNum + 1}
                          </Button>
                        );
                      }
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl"
                    disabled={page >= totalPages - 1}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile filter FAB */}
      <JobFiltersSheet
        filters={filters}
        onChange={setFilters}
        total={total}
      />
    </div>
  );
}
