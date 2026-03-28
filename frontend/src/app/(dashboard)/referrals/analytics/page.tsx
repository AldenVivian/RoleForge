"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useReferralAnalytics } from "@/hooks/use-referrals";
import {
  BarChart3,
  TrendingUp,
  Users,
  Briefcase,
  Target,
  Clock,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReferralAnalytics } from "@/types/referral";

const CHANNEL_LABELS: Record<string, string> = {
  linkedin_1st: "LinkedIn (1st)",
  linkedin_2nd: "LinkedIn (2nd)",
  community: "Community",
};

const TIER_CONFIG: Record<string, { color: string; bg: string }> = {
  hot: { color: "text-green-600 dark:text-green-400", bg: "bg-green-50 dark:bg-green-950/30" },
  warm: { color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-950/30" },
  cool: { color: "text-gray-500", bg: "bg-gray-50 dark:bg-gray-900/30" },
};

export default function ReferralAnalyticsPage() {
  const { data: analytics, isLoading } = useReferralAnalytics();

  if (isLoading) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          <h1 className="text-xl font-bold">Referral Analytics</h1>
        </div>
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!analytics || analytics.total_requests === 0) {
    return (
      <div className="p-4 sm:p-6">
        <div className="flex items-center gap-2 mb-6">
          <BarChart3 className="h-5 w-5" />
          <h1 className="text-xl font-bold">Referral Analytics</h1>
        </div>
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <BarChart3 className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm font-semibold">No analytics data yet</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
              Start creating referral requests to see conversion analytics, company responsiveness, and more.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex items-center gap-2">
        <BarChart3 className="h-5 w-5" />
        <h1 className="text-xl font-bold">Referral Analytics</h1>
      </div>

      {/* Funnel stats */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-6">
        <StatCard label="Requests" value={analytics.total_requests} icon={Target} />
        <StatCard label="Sent" value={analytics.total_sent} sub={`${analytics.send_rate}%`} icon={ArrowRight} />
        <StatCard label="Responses" value={analytics.total_responses} sub={`${analytics.response_rate}%`} icon={Users} />
        <StatCard label="Referrals" value={analytics.total_referrals} sub={`${analytics.referral_rate}%`} icon={TrendingUp} />
        <StatCard label="Interviews" value={analytics.total_interviews} sub={`${analytics.overall_conversion}%`} icon={Briefcase} />
        <StatCard label="Hired" value={analytics.total_hired} icon={Target} accent />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Channel breakdown */}
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">By Channel</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {analytics.by_channel.map((ch) => (
              <div key={ch.channel} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{CHANNEL_LABELS[ch.channel] || ch.channel}</p>
                  <p className="text-xs text-muted-foreground">
                    {ch.total} requests, {ch.responded} responses
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold">{ch.conversion_rate}%</p>
                  <p className="text-[10px] text-muted-foreground">response rate</p>
                </div>
              </div>
            ))}
            {analytics.by_channel.length === 0 && (
              <p className="text-xs text-muted-foreground">No channel data yet</p>
            )}
          </CardContent>
        </Card>

        {/* Warmth tier breakdown */}
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">By Warmth Tier</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {analytics.by_warmth_tier.map((tier) => {
              const cfg = TIER_CONFIG[tier.tier] || TIER_CONFIG.cool;
              return (
                <div key={tier.tier} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge className={cn("text-xs capitalize", cfg.bg, cfg.color)}>
                      {tier.tier}
                    </Badge>
                    <span className="text-sm">{tier.total} requests</span>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{tier.success_rate}%</p>
                    <p className="text-[10px] text-muted-foreground">
                      {tier.success_count} successful
                    </p>
                  </div>
                </div>
              );
            })}
            {analytics.avg_warmth_score != null && (
              <div className="pt-2 border-t text-xs text-muted-foreground">
                Average warmth score: <span className="font-semibold text-foreground">{analytics.avg_warmth_score}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top companies */}
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Top Companies</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {analytics.top_companies.map((c) => (
                <div key={c.company_normalized} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium">{c.company}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.total_requests} requests
                      {c.avg_response_days != null && ` · ~${c.avg_response_days}d avg reply`}
                    </p>
                  </div>
                  <span className="text-xs font-bold">{c.response_rate}%</span>
                </div>
              ))}
              {analytics.top_companies.length === 0 && (
                <p className="text-xs text-muted-foreground">No company data yet</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Weekly activity */}
        <Card className="rounded-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Weekly Activity (8 weeks)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {analytics.weekly_activity.map((w) => {
                const max = Math.max(...analytics.weekly_activity.map((x) => x.sent), 1);
                return (
                  <div key={w.week} className="flex items-center gap-2 text-xs">
                    <span className="w-14 shrink-0 text-muted-foreground">{w.week}</span>
                    <div className="flex-1 flex items-center gap-1">
                      <div
                        className="h-4 rounded bg-primary/20"
                        style={{ width: `${(w.sent / max) * 100}%`, minWidth: w.sent > 0 ? "4px" : 0 }}
                      />
                      <span className="text-muted-foreground">{w.sent}s</span>
                      <span className="text-green-600 dark:text-green-400">{w.responses}r</span>
                      <span className="text-primary">{w.referrals}ref</span>
                    </div>
                  </div>
                );
              })}
            </div>
            {analytics.avg_days_to_response != null && (
              <div className="pt-3 mt-3 border-t text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Avg. response time: <span className="font-semibold text-foreground">{analytics.avg_days_to_response} days</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  sub?: string;
  icon: React.ElementType;
  accent?: boolean;
}) {
  return (
    <Card className="rounded-xl">
      <CardContent className="p-3">
        <div className="flex items-center gap-2 text-muted-foreground mb-1">
          <Icon className="h-3.5 w-3.5" />
          <span className="text-[11px] font-medium">{label}</span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className={cn("text-2xl font-bold", accent && "text-primary")}>{value}</span>
          {sub && (
            <span className="text-[11px] text-muted-foreground">{sub}</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
