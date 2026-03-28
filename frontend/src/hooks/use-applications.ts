"use client";

import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  Application,
  ApplicationStats,
  ApplicationStatus,
  CTCBreakup,
  PaginatedApplications,
} from "@/types/application";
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
 * Fetch paginated applications with optional status filter.
 */
export function useApplications(
  page: number = 0,
  statusFilter?: ApplicationStatus
) {
  const skip = page * PAGE_SIZE;

  return useQuery<PaginatedApplications>({
    queryKey: ["applications", page, statusFilter],
    queryFn: async () => {
      const token = await getToken();
      const params = new URLSearchParams();
      params.set("skip", String(skip));
      params.set("limit", String(PAGE_SIZE));
      if (statusFilter) params.set("status", statusFilter);
      return api<PaginatedApplications>(`/applications?${params}`, { token });
    },
    placeholderData: keepPreviousData,
  });
}

/**
 * Fetch a single application by ID.
 */
export function useApplication(id: string | undefined) {
  return useQuery<Application>({
    queryKey: ["application", id],
    queryFn: async () => {
      const token = await getToken();
      return api<Application>(`/applications/${id}`, { token });
    },
    enabled: !!id,
  });
}

/**
 * Fetch application stats for the current user.
 */
export function useApplicationStats() {
  return useQuery<ApplicationStats>({
    queryKey: ["application-stats"],
    queryFn: async () => {
      const token = await getToken();
      return api<ApplicationStats>("/applications/stats", { token });
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

/**
 * Create a new application.
 */
export function useCreateApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: {
      job_id?: string;
      referral_request_id?: string;
      status?: ApplicationStatus;
      applied_via?: string;
      notes?: string;
    }) => {
      const token = await getToken();
      return api<Application>("/applications", {
        method: "POST",
        token,
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({ queryKey: ["application-stats"] });
    },
  });
}

/**
 * Update an application (status, notes, follow-up).
 */
export function useUpdateApplication() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...body
    }: {
      id: string;
      status?: ApplicationStatus;
      notes?: string;
      next_follow_up?: string;
      note?: string;
    }) => {
      const token = await getToken();
      return api<Application>(`/applications/${id}`, {
        method: "PUT",
        token,
        body: JSON.stringify(body),
      });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      queryClient.invalidateQueries({
        queryKey: ["application", variables.id],
      });
      queryClient.invalidateQueries({ queryKey: ["application-stats"] });
    },
  });
}

/**
 * Fetch CTC breakup calculation.
 */
export function useCTCBreakup(
  ctc: number | null,
  city: string | null,
  regime: string = "new"
) {
  return useQuery<CTCBreakup>({
    queryKey: ["ctc-breakup", ctc, city, regime],
    queryFn: async () => {
      const token = await getToken();
      const params = new URLSearchParams();
      params.set("ctc", String(ctc));
      params.set("city", city!);
      params.set("regime", regime);
      return api<CTCBreakup>(`/salary/ctc-breakup?${params}`, { token });
    },
    enabled: ctc != null && ctc > 0 && !!city,
    staleTime: 30 * 60 * 1000, // 30 minutes — CTC calc is deterministic
  });
}
