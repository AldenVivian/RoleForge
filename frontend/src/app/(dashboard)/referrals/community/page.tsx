"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useOwnReferrerProfiles,
  useIncomingRequests,
  useHandleIncomingRequest,
  useUpdateReferrerProfile,
} from "@/hooks/use-referrals";
import {
  Heart,
  Plus,
  Building2,
  User,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Inbox,
  Pause,
  Play,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import type { IncomingReferralRequest, ReferrerProfile } from "@/types/referral";

function IncomingRequestsPanel({ profile }: { profile: ReferrerProfile }) {
  const [expanded, setExpanded] = useState(false);
  const { data: requests, isLoading } = useIncomingRequests(
    expanded ? profile.id : undefined
  );
  const handleRequest = useHandleIncomingRequest();

  const onAction = async (
    requestId: string,
    action: "accept" | "decline"
  ) => {
    try {
      await handleRequest.mutateAsync({
        profileId: profile.id,
        requestId,
        action: { action },
      });
      toast.success(
        action === "accept"
          ? "Referral request accepted"
          : "Referral request declined"
      );
    } catch {
      toast.error(`Failed to ${action} request`);
    }
  };

  return (
    <div className="mt-3">
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-between text-xs"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="flex items-center gap-1.5">
          <Inbox className="h-3.5 w-3.5" />
          Incoming Requests
        </span>
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )}
      </Button>

      {expanded && (
        <div className="mt-2 space-y-2">
          {isLoading ? (
            <Skeleton className="h-16 rounded-lg" />
          ) : !requests || requests.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-3">
              No incoming requests
            </p>
          ) : (
            requests.map((req) => (
              <IncomingRequestCard
                key={req.id}
                request={req}
                onAccept={() => onAction(req.id, "accept")}
                onDecline={() => onAction(req.id, "decline")}
                isPending={handleRequest.isPending}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function IncomingRequestCard({
  request,
  onAccept,
  onDecline,
  isPending,
}: {
  request: IncomingReferralRequest;
  onAccept: () => void;
  onDecline: () => void;
  isPending: boolean;
}) {
  const isActionable = !["referral_submitted", "declined", "hired", "expired", "rejected"].includes(
    request.status
  );

  return (
    <div className="rounded-lg border p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted">
              <User className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium leading-none">
                {request.requester_name || "Job Seeker"}
              </p>
              {request.requester_headline && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {request.requester_headline}
                </p>
              )}
            </div>
          </div>
        </div>
        <Badge variant="outline" className="text-[10px] shrink-0">
          {request.status}
        </Badge>
      </div>

      {request.target_role_title && (
        <p className="text-xs text-muted-foreground">
          Role: {request.target_role_title}
        </p>
      )}

      {request.requester_skills.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {request.requester_skills.map((skill) => (
            <Badge
              key={skill}
              variant="secondary"
              className="text-[10px] px-1.5 py-0"
            >
              {skill}
            </Badge>
          ))}
        </div>
      )}

      {isActionable && (
        <div className="flex gap-2 pt-1">
          <Button
            size="sm"
            className="h-7 text-xs"
            onClick={onAccept}
            disabled={isPending}
          >
            <Check className="h-3 w-3 mr-1" />
            Accept
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={onDecline}
            disabled={isPending}
          >
            <X className="h-3 w-3 mr-1" />
            Decline
          </Button>
        </div>
      )}
    </div>
  );
}

function ReferrerProfileCard({ profile }: { profile: ReferrerProfile }) {
  const updateProfile = useUpdateReferrerProfile();

  const toggleActive = async () => {
    try {
      await updateProfile.mutateAsync({
        profileId: profile.id,
        data: { is_active: !profile.is_active },
      });
      toast.success(profile.is_active ? "Profile paused" : "Profile reactivated");
    } catch {
      toast.error("Failed to update profile");
    }
  };

  return (
    <Card className="rounded-xl">
      <CardContent className="pt-5">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">
                {profile.display_name}
              </h3>
              <Badge
                variant={profile.is_active ? "default" : "secondary"}
                className="text-[10px] rounded-full"
              >
                {profile.is_active ? "Active" : "Paused"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
              <Building2 className="h-3.5 w-3.5" />
              {profile.job_title ? `${profile.job_title} at ` : ""}
              {profile.company_name}
            </p>
            {profile.bio && (
              <p className="text-xs text-muted-foreground mt-2">
                {profile.bio}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="text-right text-xs text-muted-foreground">
              <p>
                {profile.referrals_this_month}/
                {profile.max_referrals_per_month} this month
              </p>
              <p className="mt-0.5">
                {profile.total_referrals_given} total given
              </p>
            </div>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={toggleActive}
                disabled={updateProfile.isPending}
              >
                {profile.is_active ? (
                  <>
                    <Pause className="h-3 w-3 mr-1" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 mr-1" />
                    Resume
                  </>
                )}
              </Button>
              <Link
                href={`/referrals/community/opt-in?edit=${profile.id}`}
                className="inline-flex"
              >
                <Button size="sm" variant="outline" className="h-7 text-xs">
                  <Pencil className="h-3 w-3 mr-1" />
                  Edit
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <Separator className="my-3" />
        <IncomingRequestsPanel profile={profile} />
      </CardContent>
    </Card>
  );
}

export default function CommunityPage() {
  const { data: profiles, isLoading } = useOwnReferrerProfiles();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Referrer Community
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Pay it forward by referring candidates at your company.
          </p>
        </div>
        <Link
          href="/referrals/community/opt-in"
          className={buttonVariants({ size: "sm" })}
        >
          <Plus className="h-4 w-4 mr-1.5" />
          Become a Referrer
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 rounded-xl" />
        </div>
      ) : !profiles || profiles.length === 0 ? (
        <Card className="rounded-xl border-dashed">
          <CardContent className="py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Heart className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-sm font-medium">
              You haven&apos;t opted in as a referrer yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">
              Help other job seekers by offering referrals at your company.
              It&apos;s a pay-it-forward model with no monetary incentives.
            </p>
            <Link
              href="/referrals/community/opt-in"
              className={buttonVariants({
                size: "sm",
                className: "mt-4",
              })}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Become a Referrer
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {profiles.map((profile) => (
            <ReferrerProfileCard key={profile.id} profile={profile} />
          ))}
        </div>
      )}
    </div>
  );
}
