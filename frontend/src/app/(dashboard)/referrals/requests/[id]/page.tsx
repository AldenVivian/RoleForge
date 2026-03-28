"use client";

import { use } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { WarmthScoreBadge } from "@/components/referrals/warmth-score-badge";
import { MessageComposer } from "@/components/referrals/message-composer";
import { useReferralRequest, useUpdateRequestStatus } from "@/hooks/use-referrals";
import {
  ArrowLeft,
  Building2,
  Briefcase,
  Calendar,
  Clock,
  User,
} from "lucide-react";
import { toast } from "sonner";
import type { ReferralStatus } from "@/types/referral";

const statusConfig: Record<
  string,
  { label: string; color: string }
> = {
  identified: { label: "Identified", color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300" },
  message_drafted: { label: "Drafted", color: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300" },
  message_sent: { label: "Sent", color: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300" },
  response_received: { label: "Responded", color: "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-300" },
  referral_submitted: { label: "Referred", color: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300" },
  interview_secured: { label: "Interview", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-300" },
  hired: { label: "Hired", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300" },
  expired: { label: "Expired", color: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300" },
  declined: { label: "Declined", color: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300" },
  rejected: { label: "Rejected", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300" },
};

function formatDate(iso?: string) {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function daysUntil(iso?: string) {
  if (!iso) return null;
  const diff = Math.ceil(
    (new Date(iso).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
  if (diff < 0) return `${Math.abs(diff)}d overdue`;
  if (diff === 0) return "Today";
  return `in ${diff}d`;
}

export default function RequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: request, isLoading } = useReferralRequest(id);
  const updateStatus = useUpdateRequestStatus();

  const handleStatusUpdate = async (newStatus: string) => {
    try {
      await updateStatus.mutateAsync({ requestId: id, status: newStatus });
      toast.success(`Status updated to ${statusConfig[newStatus]?.label || newStatus}`);
    } catch {
      toast.error("Failed to update status");
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Request not found</p>
        <Link href="/referrals">
          <Button variant="outline" className="mt-4">
            Back to Referrals
          </Button>
        </Link>
      </div>
    );
  }

  const status = statusConfig[request.status] || {
    label: request.status,
    color: "bg-gray-100 text-gray-800",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/referrals">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">
            Referral Request
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {request.target_company}
            {request.target_role_title && ` — ${request.target_role_title}`}
          </p>
        </div>
        <Badge className={status.color}>{status.label}</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left column: Details */}
        <div className="space-y-4">
          {/* Contact & Company info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {request.contact_name && (
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{request.contact_name}</span>
                  {request.contact_title && (
                    <span className="text-muted-foreground">
                      — {request.contact_title}
                    </span>
                  )}
                </div>
              )}
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span>{request.target_company}</span>
              </div>
              {request.target_role_title && (
                <div className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-muted-foreground" />
                  <span>{request.target_role_title}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span>Created {formatDate(request.created_at)}</span>
              </div>

              {request.warmth_score != null && (
                <div className="pt-1">
                  <WarmthScoreBadge
                    warmth={{
                      score: request.warmth_score,
                      tier:
                        request.warmth_score >= 70
                          ? "hot"
                          : request.warmth_score >= 40
                            ? "warm"
                            : "cool",
                      factors: [],
                    }}
                    size="sm"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              {request.status_history.length === 0 ? (
                <p className="text-xs text-muted-foreground">No status changes yet</p>
              ) : (
                <div className="space-y-3">
                  {request.status_history.map((entry, i) => {
                    const cfg = statusConfig[entry.status];
                    return (
                      <div key={i} className="flex items-start gap-3 text-sm">
                        <div className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">
                              {cfg?.label || entry.status}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatDate(entry.changed_at)}
                            </span>
                          </div>
                          {entry.note && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {entry.note}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Follow-up info */}
              {request.next_follow_up_at && (
                <>
                  <Separator className="my-3" />
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4 text-amber-500" />
                    <span>
                      Next follow-up:{" "}
                      <span className="font-medium">
                        {daysUntil(request.next_follow_up_at)}
                      </span>
                    </span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Quick status actions */}
          {!["hired", "expired", "declined", "rejected"].includes(
            request.status
          ) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Update Status</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {request.status === "message_sent" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleStatusUpdate("response_received")
                      }
                    >
                      Response Received
                    </Button>
                  )}
                  {request.status === "response_received" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleStatusUpdate("referral_submitted")
                      }
                    >
                      Referral Submitted
                    </Button>
                  )}
                  {request.status === "referral_submitted" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleStatusUpdate("interview_secured")
                      }
                    >
                      Interview Secured
                    </Button>
                  )}
                  {request.status === "interview_secured" && (
                    <Button
                      size="sm"
                      onClick={() => handleStatusUpdate("hired")}
                    >
                      Hired!
                    </Button>
                  )}
                  {["message_sent", "response_received"].includes(
                    request.status
                  ) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground"
                      onClick={() =>
                        handleStatusUpdate("declined")
                      }
                    >
                      Mark Declined
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column: Message Composer */}
        <div>
          <MessageComposer
            requestId={id}
            contactName={request.contact_name || undefined}
            contactTitle={request.contact_title || undefined}
            targetCompany={request.target_company}
            targetRole={request.target_role_title || undefined}
            referralChannel={request.referral_channel}
          />
        </div>
      </div>
    </div>
  );
}
