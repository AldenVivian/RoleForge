"use client";

import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { api, apiUpload } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";
import type {
  DiscoveryResponse,
  FollowUpItem,
  ImportStats,
  IncomingReferralRequest,
  MessageDraft,
  MessageDraftFinalize,
  MessageDraftGenerate,
  PaginatedConnections,
  PaginatedReferralRequests,
  ReferralAnalytics,
  ReferralDashboardStats,
  ReferralRequest,
  ReferralRequestCreate,
  ReferrerProfile,
  ReferrerProfileCreate,
  ReferrerRequestAction,
} from "@/types/referral";

const PAGE_SIZE = 20;

async function getToken(): Promise<string | undefined> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token;
}

// ── Connections ─────────────────────────────────────────

export function useConnections(
  page: number = 0,
  search?: string,
  company?: string
) {
  const skip = page * PAGE_SIZE;

  return useQuery<PaginatedConnections>({
    queryKey: ["connections", page, search, company],
    queryFn: async () => {
      const token = await getToken();
      const params = new URLSearchParams();
      params.set("skip", String(skip));
      params.set("limit", String(PAGE_SIZE));
      if (search) params.set("search", search);
      if (company) params.set("company", company);
      return api<PaginatedConnections>(
        `/referrals/connections?${params}`,
        { token }
      );
    },
    placeholderData: keepPreviousData,
  });
}

export function useImportCSV() {
  const queryClient = useQueryClient();

  return useMutation<ImportStats, Error, File>({
    mutationFn: async (file: File) => {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      return apiUpload<ImportStats>(
        "/referrals/connections/import/csv",
        file,
        token
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["connections"] });
      queryClient.invalidateQueries({ queryKey: ["referral-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["connection-stats"] });
    },
  });
}

export function useConnectionStats() {
  return useQuery<ImportStats>({
    queryKey: ["connection-stats"],
    queryFn: async () => {
      const token = await getToken();
      return api<ImportStats>("/referrals/connections/stats", { token });
    },
  });
}

export function useDeleteConnections() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const token = await getToken();
      return api("/referrals/connections", { method: "DELETE", token });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["connections"] });
      queryClient.invalidateQueries({ queryKey: ["referral-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["connection-stats"] });
    },
  });
}

// ── Discovery ───────────────────────────────────────────

export function useDiscoverByCompany(companySlug: string | undefined) {
  return useQuery<DiscoveryResponse>({
    queryKey: ["discover-company", companySlug],
    queryFn: async () => {
      const token = await getToken();
      return api<DiscoveryResponse>(
        `/referrals/discover/${encodeURIComponent(companySlug!)}`,
        { token }
      );
    },
    enabled: !!companySlug,
    staleTime: 5 * 60 * 1000,
  });
}

export function useDiscoverByJob(jobId: string | undefined) {
  return useQuery<DiscoveryResponse>({
    queryKey: ["discover-job", jobId],
    queryFn: async () => {
      const token = await getToken();
      return api<DiscoveryResponse>(
        `/referrals/discover/job/${jobId}`,
        { token }
      );
    },
    enabled: !!jobId,
    staleTime: 5 * 60 * 1000,
  });
}

// ── Referral Requests ───────────────────────────────────

export function useReferralRequests(
  page: number = 0,
  status?: string,
  company?: string
) {
  const skip = page * PAGE_SIZE;

  return useQuery<PaginatedReferralRequests>({
    queryKey: ["referral-requests", page, status, company],
    queryFn: async () => {
      const token = await getToken();
      const params = new URLSearchParams();
      params.set("skip", String(skip));
      params.set("limit", String(PAGE_SIZE));
      if (status) params.set("status", status);
      if (company) params.set("company", company);
      return api<PaginatedReferralRequests>(
        `/referrals/requests?${params}`,
        { token }
      );
    },
    placeholderData: keepPreviousData,
  });
}

export function useReferralRequest(requestId: string | undefined) {
  return useQuery<ReferralRequest>({
    queryKey: ["referral-request", requestId],
    queryFn: async () => {
      const token = await getToken();
      return api<ReferralRequest>(
        `/referrals/requests/${requestId}`,
        { token }
      );
    },
    enabled: !!requestId,
  });
}

export function useCreateReferralRequest() {
  const queryClient = useQueryClient();

  return useMutation<ReferralRequest, Error, ReferralRequestCreate>({
    mutationFn: async (data) => {
      const token = await getToken();
      return api<ReferralRequest>("/referrals/requests", {
        method: "POST",
        token,
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referral-requests"] });
      queryClient.invalidateQueries({ queryKey: ["referral-dashboard"] });
    },
  });
}

export function useUpdateRequestStatus() {
  const queryClient = useQueryClient();

  return useMutation<
    ReferralRequest,
    Error,
    { requestId: string; status: string; note?: string }
  >({
    mutationFn: async ({ requestId, status, note }) => {
      const token = await getToken();
      return api<ReferralRequest>(
        `/referrals/requests/${requestId}/status`,
        {
          method: "PUT",
          token,
          body: JSON.stringify({ status, note }),
        }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referral-requests"] });
      queryClient.invalidateQueries({ queryKey: ["referral-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["referral-request"] });
    },
  });
}

// ── Bulk Operations ─────────────────────────────────────

export function useBulkUpdateStatus() {
  const queryClient = useQueryClient();

  return useMutation<
    { updated: number; failed: number; errors: string[] },
    Error,
    { request_ids: string[]; status: string; note?: string }
  >({
    mutationFn: async (data) => {
      const token = await getToken();
      return api<{ updated: number; failed: number; errors: string[] }>(
        "/referrals/requests/bulk/status",
        {
          method: "PUT",
          token,
          body: JSON.stringify(data),
        }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referral-requests"] });
      queryClient.invalidateQueries({ queryKey: ["referral-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["referral-request"] });
    },
  });
}

// ── Dashboard & Follow-ups ──────────────────────────────

export function useReferralDashboard() {
  return useQuery<ReferralDashboardStats>({
    queryKey: ["referral-dashboard"],
    queryFn: async () => {
      const token = await getToken();
      return api<ReferralDashboardStats>("/referrals/dashboard", { token });
    },
    staleTime: 2 * 60 * 1000,
  });
}

export function useReferralAnalytics() {
  return useQuery<ReferralAnalytics>({
    queryKey: ["referral-analytics"],
    queryFn: async () => {
      const token = await getToken();
      return api<ReferralAnalytics>("/referrals/analytics", { token });
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useFollowUps() {
  return useQuery<FollowUpItem[]>({
    queryKey: ["follow-ups"],
    queryFn: async () => {
      const token = await getToken();
      return api<FollowUpItem[]>("/referrals/follow-ups", { token });
    },
    staleTime: 60 * 1000,
  });
}

// ── Referrer Community ──────────────────────────────────

export function useOwnReferrerProfiles() {
  return useQuery<ReferrerProfile[]>({
    queryKey: ["referrer-profiles"],
    queryFn: async () => {
      const token = await getToken();
      return api<ReferrerProfile[]>("/referrals/community/referrer-profile", { token });
    },
  });
}

export function useCreateReferrerProfile() {
  const queryClient = useQueryClient();

  return useMutation<ReferrerProfile, Error, ReferrerProfileCreate>({
    mutationFn: async (data) => {
      const token = await getToken();
      return api<ReferrerProfile>("/referrals/community/referrer-profile", {
        method: "POST",
        token,
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referrer-profiles"] });
    },
  });
}

export function useUpdateReferrerProfile() {
  const queryClient = useQueryClient();

  return useMutation<
    ReferrerProfile,
    Error,
    { profileId: string; data: Partial<ReferrerProfile> }
  >({
    mutationFn: async ({ profileId, data }) => {
      const token = await getToken();
      return api<ReferrerProfile>(
        `/referrals/community/referrer-profile/${profileId}`,
        {
          method: "PUT",
          token,
          body: JSON.stringify(data),
        }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["referrer-profiles"] });
    },
  });
}

// ── Message Drafts ────────────────────────────────────────

export function useMessageDrafts(requestId: string | undefined) {
  return useQuery<MessageDraft[]>({
    queryKey: ["message-drafts", requestId],
    queryFn: async () => {
      const token = await getToken();
      return api<MessageDraft[]>(
        `/referrals/messages/request/${requestId}`,
        { token }
      );
    },
    enabled: !!requestId,
  });
}

export function useGenerateMessage() {
  const queryClient = useQueryClient();

  return useMutation<MessageDraft, Error, MessageDraftGenerate>({
    mutationFn: async (data) => {
      const token = await getToken();
      return api<MessageDraft>("/referrals/messages/generate", {
        method: "POST",
        token,
        body: JSON.stringify(data),
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["message-drafts", variables.referral_request_id],
      });
      queryClient.invalidateQueries({ queryKey: ["referral-request"] });
      queryClient.invalidateQueries({ queryKey: ["referral-requests"] });
    },
  });
}

export function useUpdateDraft() {
  const queryClient = useQueryClient();

  return useMutation<
    MessageDraft,
    Error,
    { draftId: string; message_body_edited: string }
  >({
    mutationFn: async ({ draftId, message_body_edited }) => {
      const token = await getToken();
      return api<MessageDraft>(`/referrals/messages/${draftId}`, {
        method: "PUT",
        token,
        body: JSON.stringify({ message_body_edited }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-drafts"] });
    },
  });
}

export function useRegenerateDraft() {
  const queryClient = useQueryClient();

  return useMutation<
    MessageDraft,
    Error,
    { draftId: string; feedback?: string }
  >({
    mutationFn: async ({ draftId, feedback }) => {
      const token = await getToken();
      return api<MessageDraft>(
        `/referrals/messages/${draftId}/regenerate`,
        {
          method: "POST",
          token,
          body: JSON.stringify({ feedback }),
        }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-drafts"] });
    },
  });
}

export function useFinalizeDraft() {
  const queryClient = useQueryClient();

  return useMutation<
    MessageDraft,
    Error,
    { draftId: string; sent_via: MessageDraftFinalize["sent_via"] }
  >({
    mutationFn: async ({ draftId, sent_via }) => {
      const token = await getToken();
      return api<MessageDraft>(
        `/referrals/messages/${draftId}/finalize`,
        {
          method: "PUT",
          token,
          body: JSON.stringify({ sent_via }),
        }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-drafts"] });
      queryClient.invalidateQueries({ queryKey: ["referral-request"] });
      queryClient.invalidateQueries({ queryKey: ["referral-requests"] });
      queryClient.invalidateQueries({ queryKey: ["referral-dashboard"] });
    },
  });
}

// ── Referrer Community (extended) ─────────────────────────

export function useBrowseReferrers(company?: string) {
  return useQuery<ReferrerProfile[]>({
    queryKey: ["browse-referrers", company],
    queryFn: async () => {
      const token = await getToken();
      const params = new URLSearchParams();
      if (company) params.set("company", company);
      return api<ReferrerProfile[]>(
        `/referrals/community/browse?${params}`,
        { token }
      );
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useIncomingRequests(profileId: string | undefined) {
  return useQuery<IncomingReferralRequest[]>({
    queryKey: ["incoming-requests", profileId],
    queryFn: async () => {
      const token = await getToken();
      return api<IncomingReferralRequest[]>(
        `/referrals/community/referrer-profile/${profileId}/requests`,
        { token }
      );
    },
    enabled: !!profileId,
  });
}

export function useHandleIncomingRequest() {
  const queryClient = useQueryClient();

  return useMutation<
    { status: string; message: string },
    Error,
    { profileId: string; requestId: string; action: ReferrerRequestAction }
  >({
    mutationFn: async ({ profileId, requestId, action }) => {
      const token = await getToken();
      return api<{ status: string; message: string }>(
        `/referrals/community/referrer-profile/${profileId}/requests/${requestId}`,
        {
          method: "PUT",
          token,
          body: JSON.stringify(action),
        }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["incoming-requests"] });
      queryClient.invalidateQueries({ queryKey: ["referrer-profiles"] });
    },
  });
}
