"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { WarmthScoreBadge } from "./warmth-score-badge";
import { useDiscoverByJob, useCreateReferralRequest } from "@/hooks/use-referrals";
import { Users, ArrowRight, Upload, Send } from "lucide-react";
import { toast } from "sonner";
import type { ReferralPath } from "@/types/referral";

const channelLabels: Record<string, string> = {
  linkedin_1st: "Your Network",
  linkedin_2nd: "Through Your Network",
  community: "Community Referrers",
};

interface ReferralDiscoveryPanelProps {
  jobId: string;
  companyName: string;
  compact?: boolean;
}

export function ReferralDiscoveryPanel({
  jobId,
  companyName,
  compact = false,
}: ReferralDiscoveryPanelProps) {
  const { data, isLoading } = useDiscoverByJob(jobId);

  if (isLoading) {
    return (
      <Card className="rounded-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Referral Paths</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.total_paths === 0) {
    return (
      <Card className="rounded-xl border-dashed">
        <CardContent className="py-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Users className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="mt-3 text-sm font-medium">
            No referral paths to {companyName}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Import your LinkedIn connections to discover warm introductions.
          </p>
          <Link
            href="/referrals/connections/import"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "mt-4",
            })}
          >
            <Upload className="h-4 w-4 mr-1.5" />
            Import Connections
          </Link>
        </CardContent>
      </Card>
    );
  }

  const displayPaths = compact ? data.paths.slice(0, 3) : data.paths;

  // Group by channel
  const grouped: Record<string, ReferralPath[]> = {};
  for (const path of displayPaths) {
    const key = path.channel;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(path);
  }

  return (
    <Card className="rounded-xl">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">
            Referral Paths ({data.total_paths})
          </CardTitle>
          {compact && data.total_paths > 3 && (
            <Link
              href={`/referrals/discover?company=${encodeURIComponent(companyName)}`}
              className="text-xs text-primary hover:underline inline-flex items-center gap-1"
            >
              See all <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {Object.entries(grouped).map(([channel, paths]) => (
          <div key={channel}>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              {channelLabels[channel] || channel}
            </p>
            <div className="space-y-2">
              {paths.map((path, i) => (
                <PathCard key={`${path.contact_name}-${i}`} path={path} jobId={jobId} compact={compact} />
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function PathCard({
  path,
  jobId,
  compact = false,
}: {
  path: ReferralPath;
  jobId: string;
  compact?: boolean;
}) {
  const createRequest = useCreateReferralRequest();

  const handleRequest = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await createRequest.mutateAsync({
        target_company: path.company || "",
        target_company_normalized: path.company_normalized || "",
        target_job_id: jobId,
        target_role_title: path.contact_title || undefined,
        connection_id: path.connection_id || undefined,
        referrer_profile_id: path.referrer_profile_id || undefined,
        referral_channel: path.channel,
      });
      toast.success("Referral request created");
    } catch {
      toast.error("Failed to create request");
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-muted/30 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        {/* Avatar */}
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-sm">
          {path.contact_name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium truncate">{path.contact_name}</p>
          {path.contact_title && (
            <p className="text-xs text-muted-foreground truncate">
              {path.contact_title}
            </p>
          )}
          {path.shared_signals.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {path.shared_signals.slice(0, 2).map((signal) => (
                <Badge
                  key={signal}
                  variant="secondary"
                  className="text-[10px] px-1.5 py-0 h-4 rounded-full"
                >
                  {signal}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <WarmthScoreBadge warmth={path.warmth} size="sm" />
        {compact && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={handleRequest}
            disabled={createRequest.isPending}
          >
            <Send className="h-3 w-3 mr-1" />
            Request
          </Button>
        )}
      </div>
    </div>
  );
}
