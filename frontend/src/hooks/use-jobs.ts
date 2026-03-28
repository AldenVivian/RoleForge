"use client";

import {
  useQuery,
  useInfiniteQuery,
  keepPreviousData,
} from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  ATSScore,
  HiringProbability,
  Job,
  JobFilters,
  MatchedJob,
  PaginatedJobs,
  PaginatedMatchedJobs,
  PrioritizedJobsList,
} from "@/types/job";
import { createClient } from "@/lib/supabase/client";

const PAGE_SIZE = 20;

async function getToken(): Promise<string | undefined> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token;
}

function buildQuery(filters: JobFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.location) params.set("location", filters.location);
  if (filters.salary_min_lpa != null)
    params.set("salary_min_lpa", String(filters.salary_min_lpa));
  if (filters.salary_max_lpa != null)
    params.set("salary_max_lpa", String(filters.salary_max_lpa));
  if (filters.experience_min != null)
    params.set("experience_min", String(filters.experience_min));
  if (filters.experience_max != null)
    params.set("experience_max", String(filters.experience_max));
  if (filters.is_remote != null)
    params.set("is_remote", String(filters.is_remote));
  if (filters.is_fresher != null)
    params.set("is_fresher", String(filters.is_fresher));
  return params.toString();
}

/**
 * Fetch paginated jobs with filters.
 */
export function useJobs(filters: JobFilters, page: number = 0) {
  const skip = page * PAGE_SIZE;

  return useQuery<PaginatedJobs>({
    queryKey: ["jobs", filters, page],
    queryFn: async () => {
      const token = await getToken();
      const query = buildQuery(filters);
      const sep = query ? "&" : "";
      return api<PaginatedJobs>(
        `/jobs?skip=${skip}&limit=${PAGE_SIZE}${sep}${query}`,
        { token }
      );
    },
    placeholderData: keepPreviousData,
  });
}

/**
 * Fetch infinite-scroll jobs list.
 */
export function useInfiniteJobs(filters: JobFilters) {
  return useInfiniteQuery<PaginatedJobs>({
    queryKey: ["jobs-infinite", filters],
    queryFn: async ({ pageParam }) => {
      const token = await getToken();
      const query = buildQuery(filters);
      const sep = query ? "&" : "";
      return api<PaginatedJobs>(
        `/jobs?skip=${pageParam}&limit=${PAGE_SIZE}${sep}${query}`,
        { token }
      );
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const nextSkip = lastPage.skip + lastPage.limit;
      return nextSkip < lastPage.total ? nextSkip : undefined;
    },
  });
}

/**
 * Fetch a single job by ID.
 */
export function useJob(jobId: string | undefined) {
  return useQuery<Job>({
    queryKey: ["job", jobId],
    queryFn: async () => {
      const token = await getToken();
      return api<Job>(`/jobs/${jobId}`, { token });
    },
    enabled: !!jobId,
  });
}

/**
 * Fetch personalized job matches for the current user.
 */
export function useMatchedJobs(page: number = 0) {
  const skip = page * PAGE_SIZE;

  return useQuery<PaginatedMatchedJobs>({
    queryKey: ["matched-jobs", page],
    queryFn: async () => {
      const token = await getToken();
      return api<PaginatedMatchedJobs>(
        `/jobs/match?skip=${skip}&limit=${PAGE_SIZE}`,
        { method: "POST", token }
      );
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Fetch match score for a specific job.
 */
export function useJobMatchScore(jobId: string | undefined) {
  return useQuery<MatchedJob>({
    queryKey: ["job-match-score", jobId],
    queryFn: async () => {
      const token = await getToken();
      return api<MatchedJob>(`/jobs/${jobId}/match-score`, { token });
    },
    enabled: !!jobId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Fetch ATS score for the user's resume against a specific job.
 */
export function useATSScore(jobId: string | undefined) {
  return useQuery<ATSScore>({
    queryKey: ["ats-score", jobId],
    queryFn: async () => {
      const token = await getToken();
      return api<ATSScore>(`/jobs/${jobId}/ats-score`, { token });
    },
    enabled: !!jobId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Fetch fresher-friendly jobs for the dashboard section.
 */
export function useFresherJobs(page: number = 0) {
  const skip = page * PAGE_SIZE;

  return useQuery<PaginatedJobs>({
    queryKey: ["fresher-jobs", page],
    queryFn: async () => {
      const token = await getToken();
      return api<PaginatedJobs>(
        `/jobs/fresher?skip=${skip}&limit=5`,
        { token }
      );
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

/**
 * Fetch hiring probability for a specific job.
 */
export function useHiringProbability(jobId: string | undefined) {
  return useQuery<HiringProbability>({
    queryKey: ["hiring-probability", jobId],
    queryFn: async () => {
      const token = await getToken();
      return api<HiringProbability>(`/jobs/${jobId}/hiring-probability`, {
        token,
      });
    },
    enabled: !!jobId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Fetch top jobs ranked by hiring probability.
 */
export function usePrioritizedJobs(limit: number = 5) {
  return useQuery<PrioritizedJobsList>({
    queryKey: ["prioritized-jobs", limit],
    queryFn: async () => {
      const token = await getToken();
      return api<PrioritizedJobsList>(
        `/jobs/prioritized?limit=${limit}`,
        { method: "POST", token }
      );
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
