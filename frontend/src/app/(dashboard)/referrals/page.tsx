"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ReferralPipeline } from "@/components/referrals/referral-pipeline";
import { useReferralDashboard, useFollowUps, useGenerateMessage, useUpdateRequestStatus } from "@/hooks/use-referrals";
import {
  Users,
  Upload,
  Bell,
  Building2,
  TrendingUp,
  ArrowRight,
  Clock,
  Sparkles,
  LayoutGrid,
  List,
  AlertCircle,
  MessageSquare,
} from "lucide-react";

export default function ReferralsPage() {
  const { data: stats, isLoading } = useReferralDashboard();
  const { data: followUps } = useFollowUps();
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const generateMessage = useGenerateMessage();
  const updateStatus = useUpdateRequestStatus();

  function handleNudge(requestId: string) {
    // Generate a follow-up message draft and advance the follow-up count
    generateMessage.mutate(
      {
        referral_request_id: requestId,
        channel: "linkedin_dm",
        is_follow_up: true,
      },
      {
        onSuccess: () => {
          // Navigate to the request detail to review the generated follow-up
          window.location.href = `/referrals/requests/${requestId}`;
        },
      }
    );
  }

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Referrals</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your referral pipeline and discover warm introductions
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/referrals/connections/import"
            className={buttonVariants({ variant: "outline", size: "sm", className: "rounded-lg text-[12px]" })}
          >
            <Upload className="h-3.5 w-3.5 mr-1.5" />
            Import
          </Link>
          <Link
            href="/referrals/discover"
            className={buttonVariants({ size: "sm", className: "rounded-lg text-[12px]" })}
          >
            <Sparkles className="h-3.5 w-3.5 mr-1.5" />
            Discover
          </Link>
        </div>
      </div>

      {/* Stats + Follow-ups row */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Stats cards */}
        <div className="lg:col-span-2">
          {isLoading ? (
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
          ) : stats ? (
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              <MiniStatCard
                title="Connections"
                value={stats.total_connections}
                subtitle={`${stats.companies_with_connections} companies`}
                icon={Users}
                iconColor="text-blue-600 dark:text-blue-400"
                iconBg="bg-blue-50 dark:bg-blue-950/30"
              />
              <MiniStatCard
                title="Active Requests"
                value={stats.total_requests}
                subtitle={
                  stats.by_status.message_sent
                    ? `${stats.by_status.message_sent} awaiting`
                    : "Start discovering"
                }
                icon={TrendingUp}
                iconColor="text-purple-600 dark:text-purple-400"
                iconBg="bg-purple-50 dark:bg-purple-950/30"
              />
              <MiniStatCard
                title="Avg Warmth"
                value={stats.avg_warmth_score != null ? Math.round(stats.avg_warmth_score) : "\u2014"}
                subtitle="Across requests"
                icon={Building2}
                iconColor="text-green-600 dark:text-green-400"
                iconBg="bg-green-50 dark:bg-green-950/30"
              />
              <MiniStatCard
                title="Follow-ups"
                value={stats.follow_ups_due}
                subtitle={stats.follow_ups_due > 0 ? "Needs attention" : "All caught up"}
                icon={Bell}
                iconColor="text-amber-600 dark:text-amber-400"
                iconBg="bg-amber-50 dark:bg-amber-950/30"
                highlight={stats.follow_ups_due > 0}
              />
            </div>
          ) : null}
        </div>

        {/* Follow-up alerts */}
        <Card className="lg:col-span-1 border-border/50">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold">Follow-ups</CardTitle>
              {followUps && followUps.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                  <AlertCircle className="h-2.5 w-2.5" />
                  {followUps.length}
                </span>
              )}
            </div>
            <CardDescription className="text-[11px]">
              Next best actions to unblock referrals
            </CardDescription>
          </CardHeader>
          <CardContent>
            {followUps && followUps.length > 0 ? (
              <div className="space-y-2">
                {followUps.slice(0, 4).map((item) => (
                  <div
                    key={item.request_id}
                    className="flex items-center justify-between rounded-lg bg-muted/30 px-2.5 py-2 text-[12px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-6 w-6 rounded-md bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center shrink-0">
                        <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                          {(item.contact_name || item.target_company).charAt(0)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate text-[12px]">
                          {item.contact_name || item.target_company}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge
                        variant="outline"
                        className="text-[9px] font-semibold text-amber-600 dark:text-amber-400 border-amber-200/60 dark:border-amber-800/40 rounded-md px-1.5"
                      >
                        {item.days_overdue > 0 ? `${item.days_overdue}d` : "Today"}
                      </Badge>
                      <button
                        onClick={() => handleNudge(item.request_id)}
                        disabled={generateMessage.isPending}
                        className="rounded-md bg-card border border-border/60 px-2 py-0.5 text-[10px] font-medium hover:bg-muted transition-colors disabled:opacity-50"
                      >
                        {generateMessage.isPending ? "..." : "Nudge"}
                      </button>
                    </div>
                  </div>
                ))}
                {followUps.length > 4 && (
                  <Link
                    href="/referrals?tab=follow-ups"
                    className="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    View all {followUps.length}
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-[80px] rounded-lg border border-dashed border-border/40">
                <p className="text-[11px] text-muted-foreground/50">No follow-ups due</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Pipeline section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold">Pipeline</h2>
          {/* View toggle */}
          <div className="flex items-center gap-1 rounded-lg border border-border/60 p-0.5">
            <button
              onClick={() => setViewMode("kanban")}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                viewMode === "kanban"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Pipeline
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                viewMode === "list"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
        </div>
        <ReferralPipeline viewMode={viewMode} />
      </div>
    </div>
  );
}

function MiniStatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor,
  iconBg,
  highlight,
}: {
  title: string;
  value: number | string;
  subtitle: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  highlight?: boolean;
}) {
  return (
    <Card className={`border-border/50 ${highlight ? "ring-1 ring-amber-300/40 dark:ring-amber-700/40" : ""}`}>
      <CardContent className="p-3.5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              {title}
            </p>
            <p className="text-xl font-bold tracking-tight mt-1">{value}</p>
          </div>
          <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
            <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
          </div>
        </div>
        <p className="text-[10px] text-muted-foreground/70 mt-1">{subtitle}</p>
      </CardContent>
    </Card>
  );
}
