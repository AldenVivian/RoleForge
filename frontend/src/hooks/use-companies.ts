"use client";

import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  Company,
  CompanySummary,
  PaginatedCompanies,
} from "@/types/company";
import type { PaginatedJobs } from "@/types/job";
import { createClient } from "@/lib/supabase/client";

const PAGE_SIZE = 20;

async function getToken(): Promise<string | undefined> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token;
}

/**
 * Fetch paginated companies with optional search.
 */
export function useCompanies(search?: string, page: number = 0) {
  const skip = page * PAGE_SIZE;

  return useQuery<PaginatedCompanies>({
    queryKey: ["companies", search, page],
    queryFn: async () => {
      const token = await getToken();
      const params = new URLSearchParams();
      params.set("skip", String(skip));
      params.set("limit", String(PAGE_SIZE));
      if (search) params.set("search", search);
      return api<PaginatedCompanies>(`/companies?${params.toString()}`, {
        token,
      });
    },
    placeholderData: keepPreviousData,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

/**
 * Fetch full company insights by slug.
 */
export function useCompanyInsights(slug: string | undefined) {
  return useQuery<Company>({
    queryKey: ["company-insights", slug],
    queryFn: async () => {
      const token = await getToken();
      return api<Company>(`/companies/${slug}/insights`, { token });
    },
    enabled: !!slug,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Fetch active jobs for a company.
 */
export function useCompanyJobs(slug: string | undefined, page: number = 0) {
  const skip = page * PAGE_SIZE;

  return useQuery<PaginatedJobs>({
    queryKey: ["company-jobs", slug, page],
    queryFn: async () => {
      const token = await getToken();
      return api<PaginatedJobs>(
        `/companies/${slug}/jobs?skip=${skip}&limit=${PAGE_SIZE}`,
        { token }
      );
    },
    enabled: !!slug,
    placeholderData: keepPreviousData,
  });
}
