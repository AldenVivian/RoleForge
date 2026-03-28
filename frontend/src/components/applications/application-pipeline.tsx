"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useApplications, useUpdateApplication } from "@/hooks/use-applications";
import { cn, formatSalaryLPA, formatTimeAgo } from "@/lib/utils";
import {
  MoreHorizontal,
  ArrowRight,
  Building2,
  MapPin,
  Clock,
  ClipboardList,
  IndianRupee,
  Users,
  List,
  LayoutGrid,
} from "lucide-react";
import type { Application, ApplicationStatus } from "@/types/application";

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; dot: string; headerBg: string; headerText: string }
> = {
  saved: { label: "Saved", color: "text-gray-600 dark:text-gray-400", bg: "bg-gray-100 dark:bg-gray-800/50", dot: "bg-gray-400", headerBg: "bg-gray-500", headerText: "text-white" },
  applied: { label: "Applied", color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-950/30", dot: "bg-blue-500", headerBg: "bg-blue-500", headerText: "text-white" },
  referred: { label: "Referred", color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-950/30", dot: "bg-purple-500", headerBg: "bg-purple-500", headerText: "text-white" },
  in_review: { label: "In Review", color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-950/30", dot: "bg-amber-500", headerBg: "bg-amber-500", headerText: "text-white" },
  interview: { label: "Interview", color: "text-teal-600 dark:text-teal-400", bg: "bg-teal-50 dark:bg-teal-950/30", dot: "bg-teal-500", headerBg: "bg-teal-500", headerText: "text-white" },
  offer: { label: "Offer", color: "text-green-600 dark:text-green-400", bg: "bg-green-50 dark:bg-green-950/30", dot: "bg-green-500", headerBg: "bg-emerald-500", headerText: "text-white" },
  rejected: { label: "Rejected", color: "text-red-500", bg: "bg-red-50 dark:bg-red-950/30", dot: "bg-red-500", headerBg: "bg-red-500", headerText: "text-white" },
  withdrawn: { label: "Withdrawn", color: "text-gray-500", bg: "bg-gray-50 dark:bg-gray-900/30", dot: "bg-gray-400", headerBg: "bg-gray-400", headerText: "text-white" },
};

const VALID_TRANSITIONS: Record<string, ApplicationStatus[]> = {
  saved: ["applied", "referred", "withdrawn"],
  applied: ["in_review", "interview", "referred", "rejected", "withdrawn"],
  referred: ["in_review", "interview", "rejected", "withdrawn"],
  in_review: ["interview", "rejected", "withdrawn"],
  interview: ["offer", "rejected", "withdrawn"],
  offer: ["withdrawn"],
  rejected: [],
  withdrawn: [],
};

const PIPELINE_STATUSES: ApplicationStatus[] = [
  "saved",
  "applied",
  "referred",
  "in_review",
  "interview",
  "offer",
];

interface ApplicationPipelineProps {
  statusFilter?: ApplicationStatus;
  viewMode?: "kanban" | "list";
}

export function ApplicationPipeline({ statusFilter, viewMode = "kanban" }: ApplicationPipelineProps) {
  const [page] = useState(0);
  const { data, isLoading } = useApplications(page, statusFilter);
  const updateApp = useUpdateApplication();

  if (isLoading) {
    return viewMode === "kanban" ? (
      <div className="flex gap-4 overflow-x-auto pb-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="w-[280px] shrink-0 space-y-3">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ))}
      </div>
    ) : (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[72px] w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!data || data.items.length === 0) {
    return (
      <Card className="rounded-xl border-dashed border-border/50">
        <CardContent className="py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
            <ClipboardList className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="mt-4 text-sm font-semibold">No applications yet</p>
          <p className="mt-1 text-[13px] text-muted-foreground max-w-xs mx-auto">
            Save jobs or apply to start tracking your applications in one place.
          </p>
          <Button variant="outline" size="sm" className="mt-4 rounded-lg" render={<Link href="/jobs" />}>
            Browse Jobs
            <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Group by status
  const grouped: Record<string, Application[]> = {};
  for (const app of data.items) {
    if (!grouped[app.status]) grouped[app.status] = [];
    grouped[app.status].push(app);
  }

  if (viewMode === "kanban") {
    return (
      <KanbanView
        grouped={grouped}
        onStatusChange={(id, status) => updateApp.mutate({ id, status })}
      />
    );
  }

  return (
    <ListView
      items={data.items}
      total={data.total}
      onStatusChange={(id, status) => updateApp.mutate({ id, status })}
    />
  );
}

function KanbanView({
  grouped,
  onStatusChange,
}: {
  grouped: Record<string, Application[]>;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
}) {
  const displayStatuses = PIPELINE_STATUSES;

  return (
    <div className="flex gap-3 overflow-x-auto pb-4 -mx-4 px-4 sm:-mx-6 sm:px-6">
      {displayStatuses.map((status) => {
        const config = STATUS_CONFIG[status];
        const items = grouped[status] || [];

        return (
          <div
            key={status}
            className="w-[272px] shrink-0 flex flex-col"
          >
            {/* Column header */}
            <div className={cn("flex items-center justify-between rounded-lg px-3 py-2", config.headerBg)}>
              <span className={cn("text-[12px] font-semibold", config.headerText)}>
                {config.label}
              </span>
              <span className={cn("text-[11px] font-bold opacity-80", config.headerText)}>
                {items.length}
              </span>
            </div>

            {/* Column body */}
            <div className="mt-2 space-y-2 min-h-[120px]">
              {items.map((app) => (
                <KanbanCard
                  key={app.id}
                  application={app}
                  onStatusChange={(newStatus) => onStatusChange(app.id, newStatus)}
                />
              ))}
              {items.length === 0 && (
                <div className="flex items-center justify-center h-[100px] rounded-xl border border-dashed border-border/40 text-[11px] text-muted-foreground/50">
                  No items
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function KanbanCard({
  application,
  onStatusChange,
}: {
  application: Application;
  onStatusChange: (status: ApplicationStatus) => void;
}) {
  const config = STATUS_CONFIG[application.status] || STATUS_CONFIG.saved;
  const transitions = VALID_TRANSITIONS[application.status] || [];

  return (
    <div className="group rounded-xl border border-border/50 bg-card p-3 transition-all duration-150 hover:shadow-md hover:border-border">
      {/* Company + Menu */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold", config.bg, config.color)}>
            {(application.company_name || "?").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold truncate leading-tight">
              {application.company_name || "Unknown"}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {application.job_title || "Untitled Position"}
            </p>
          </div>
        </div>
        {transitions.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" size="sm" className="h-6 w-6 p-0 shrink-0 rounded-md opacity-0 group-hover:opacity-100 transition-opacity" />}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
              <span className="sr-only">Move to</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-lg w-40">
              {transitions.map((target) => {
                const targetConfig = STATUS_CONFIG[target];
                if (!targetConfig) return null;
                return (
                  <DropdownMenuItem
                    key={target}
                    onClick={() => onStatusChange(target)}
                    className="text-[12px] rounded-md"
                  >
                    <span className={cn("h-2 w-2 rounded-full mr-2", targetConfig.dot)} />
                    {targetConfig.label}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Tags row */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {application.referral_request_id && (
          <span className="inline-flex items-center gap-0.5 rounded-md bg-purple-50 dark:bg-purple-950/30 px-1.5 py-0.5 text-[10px] font-medium text-purple-600 dark:text-purple-400">
            <Users className="h-2.5 w-2.5" />
            Referral
          </span>
        )}
        {(application.salary_min_lpa || application.salary_max_lpa) && (
          <span className="inline-flex items-center gap-0.5 rounded-md bg-muted/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">
            <IndianRupee className="h-2.5 w-2.5" />
            {formatSalaryLPA(application.salary_min_lpa, application.salary_max_lpa)}
          </span>
        )}
        {application.location && (
          <span className="inline-flex items-center gap-0.5 rounded-md bg-muted/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">
            <MapPin className="h-2.5 w-2.5" />
            <span className="truncate max-w-[80px]">{application.location}</span>
          </span>
        )}
      </div>

      {/* Footer */}
      <div className="mt-2.5 flex items-center justify-between">
        {application.next_follow_up ? (
          <span className="flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400 font-medium">
            <Clock className="h-2.5 w-2.5" />
            Follow up {formatTimeAgo(application.next_follow_up)}
          </span>
        ) : application.applied_at ? (
          <span className="text-[10px] text-muted-foreground/50">
            {formatTimeAgo(application.applied_at)}
          </span>
        ) : (
          <span />
        )}
        {application.match_score != null && (
          <span className={cn(
            "text-[10px] font-bold rounded-md px-1.5 py-0.5",
            application.match_score >= 80 ? "bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400" :
            application.match_score >= 60 ? "bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400" :
            "bg-muted/60 text-muted-foreground"
          )}>
            {Math.round(application.match_score)}% match
          </span>
        )}
      </div>
    </div>
  );
}

function ListView({
  items,
  total,
  onStatusChange,
}: {
  items: Application[];
  total: number;
  onStatusChange: (id: string, status: ApplicationStatus) => void;
}) {
  return (
    <div className="space-y-2">
      {items.map((app) => (
        <ListCard
          key={app.id}
          application={app}
          onStatusChange={(newStatus) => onStatusChange(app.id, newStatus)}
        />
      ))}
      {total > PAGE_SIZE && (
        <p className="text-center text-xs text-muted-foreground pt-2">
          Showing {items.length} of {total} applications
        </p>
      )}
    </div>
  );
}

const PAGE_SIZE = 20;

function ListCard({
  application,
  onStatusChange,
}: {
  application: Application;
  onStatusChange: (status: ApplicationStatus) => void;
}) {
  const config = STATUS_CONFIG[application.status] || STATUS_CONFIG.saved;
  const transitions = VALID_TRANSITIONS[application.status] || [];

  return (
    <div className="group flex items-center gap-3 rounded-xl border border-border/50 bg-card p-3 sm:p-3.5 transition-all duration-150 hover:border-border hover:shadow-sm">
      {/* Company avatar */}
      <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold", config.bg, config.color)}>
        {(application.company_name || "?").charAt(0).toUpperCase()}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-semibold truncate">
            {application.job_title || "Untitled Position"}
          </p>
          <Badge
            variant="outline"
            className={cn("shrink-0 rounded-md text-[9px] font-bold uppercase tracking-wider px-1.5 py-0 border-transparent", config.bg, config.color)}
          >
            {config.label}
          </Badge>
          {application.referral_request_id && (
            <Badge
              variant="outline"
              className="shrink-0 rounded-md text-[9px] font-bold uppercase tracking-wider px-1.5 py-0 border-transparent bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400"
            >
              <Users className="h-2.5 w-2.5 mr-0.5" />
              Referral
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
          {application.company_name && (
            <span className="flex items-center gap-1 truncate">
              <Building2 className="h-3 w-3 shrink-0" />
              {application.company_name}
            </span>
          )}
          {application.location && (
            <>
              <span className="text-border/60">|</span>
              <span className="flex items-center gap-1 truncate">
                <MapPin className="h-3 w-3 shrink-0" />
                {application.location}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Applied date */}
      {application.applied_at && (
        <span className="hidden lg:block text-[10px] text-muted-foreground/50 shrink-0">
          {formatTimeAgo(application.applied_at)}
        </span>
      )}

      {/* Actions */}
      {transitions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0 rounded-md opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity" />}
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
            <span className="sr-only">Move to</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-lg">
            {transitions.map((target) => {
              const targetConfig = STATUS_CONFIG[target];
              if (!targetConfig) return null;
              return (
                <DropdownMenuItem
                  key={target}
                  onClick={() => onStatusChange(target)}
                  className="text-[12px] rounded-md"
                >
                  <span className={cn("h-2 w-2 rounded-full mr-2", targetConfig.dot)} />
                  Move to {targetConfig.label}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
