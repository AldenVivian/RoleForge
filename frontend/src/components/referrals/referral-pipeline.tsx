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
import { useReferralRequests, useUpdateRequestStatus, useBulkUpdateStatus } from "@/hooks/use-referrals";
import { cn, formatTimeAgo } from "@/lib/utils";
import {
  MoreHorizontal,
  ArrowRight,
  Building2,
  Clock,
  Sparkles,
  MessageSquare,
  Send,
  CheckCircle,
  CheckSquare,
  Square,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { ReferralRequest, ReferralStatus } from "@/types/referral";

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; dot: string; headerBg: string; headerText: string; icon?: React.ElementType }
> = {
  identified: { label: "Identified", color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-950/30", dot: "bg-blue-500", headerBg: "bg-blue-500", headerText: "text-white" },
  message_drafted: { label: "Drafted", color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-950/30", dot: "bg-purple-500", headerBg: "bg-purple-500", headerText: "text-white", icon: MessageSquare },
  message_sent: { label: "Sent", color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-950/30", dot: "bg-amber-500", headerBg: "bg-amber-500", headerText: "text-white", icon: Send },
  response_received: { label: "Responded", color: "text-teal-600 dark:text-teal-400", bg: "bg-teal-50 dark:bg-teal-950/30", dot: "bg-teal-500", headerBg: "bg-teal-500", headerText: "text-white" },
  referral_submitted: { label: "Referred", color: "text-green-600 dark:text-green-400", bg: "bg-green-50 dark:bg-green-950/30", dot: "bg-green-500", headerBg: "bg-green-500", headerText: "text-white", icon: CheckCircle },
  interview_secured: { label: "Interview", color: "text-green-700 dark:text-green-300", bg: "bg-green-50 dark:bg-green-950/30", dot: "bg-green-600", headerBg: "bg-emerald-600", headerText: "text-white" },
  hired: { label: "Hired", color: "text-green-800 dark:text-green-200", bg: "bg-green-100 dark:bg-green-950/40", dot: "bg-green-700", headerBg: "bg-emerald-700", headerText: "text-white" },
  expired: { label: "Expired", color: "text-gray-500", bg: "bg-gray-50 dark:bg-gray-900/30", dot: "bg-gray-400", headerBg: "bg-gray-400", headerText: "text-white" },
  declined: { label: "Declined", color: "text-red-500", bg: "bg-red-50 dark:bg-red-950/30", dot: "bg-red-500", headerBg: "bg-red-500", headerText: "text-white" },
  rejected: { label: "Rejected", color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-950/30", dot: "bg-red-600", headerBg: "bg-red-600", headerText: "text-white" },
};

const VALID_TRANSITIONS: Record<string, string[]> = {
  identified: ["message_drafted", "expired", "declined"],
  message_drafted: ["message_sent", "identified", "expired", "declined"],
  message_sent: ["response_received", "expired", "declined"],
  response_received: ["referral_submitted", "declined", "rejected"],
  referral_submitted: ["interview_secured", "rejected"],
  interview_secured: ["hired", "rejected"],
};

const PIPELINE_STATUSES: ReferralStatus[] = [
  "identified",
  "message_drafted",
  "message_sent",
  "response_received",
  "referral_submitted",
  "interview_secured",
  "hired",
];

interface ReferralPipelineProps {
  statusFilter?: string;
  viewMode?: "kanban" | "list";
}

export function ReferralPipeline({ statusFilter, viewMode = "kanban" }: ReferralPipelineProps) {
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { data, isLoading } = useReferralRequests(page, statusFilter);
  const updateStatus = useUpdateRequestStatus();
  const bulkUpdate = useBulkUpdateStatus();

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (!data) return;
    setSelected(new Set(data.items.map((r) => r.id)));
  };

  const clearSelection = () => setSelected(new Set());

  const handleBulkStatusChange = async (status: string) => {
    if (selected.size === 0) return;
    try {
      const result = await bulkUpdate.mutateAsync({
        request_ids: Array.from(selected),
        status,
      });
      toast.success(`Updated ${result.updated} requests`);
      if (result.failed > 0) {
        toast.error(`${result.failed} failed: ${result.errors.slice(0, 2).join(", ")}`);
      }
      clearSelection();
    } catch {
      toast.error("Bulk update failed");
    }
  };

  if (isLoading) {
    return viewMode === "kanban" ? (
      <div className="flex gap-3 overflow-x-auto pb-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="w-[260px] shrink-0 space-y-2">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ))}
      </div>
    ) : (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[68px] w-full rounded-xl" />
        ))}
      </div>
    );
  }

  if (!data || data.items.length === 0) {
    return (
      <Card className="rounded-xl border-dashed border-border/50">
        <CardContent className="py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
            <Sparkles className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="mt-4 text-sm font-semibold">No referral requests yet</p>
          <p className="mt-1 text-[13px] text-muted-foreground max-w-xs mx-auto">
            Discover referral paths from job listings to get started with warm introductions.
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
  const grouped: Record<string, ReferralRequest[]> = {};
  for (const req of data.items) {
    if (!grouped[req.status]) grouped[req.status] = [];
    grouped[req.status].push(req);
  }

  const PAGE_SIZE = 20;
  const totalPages = Math.ceil((data.total || 0) / PAGE_SIZE);
  const hasPrev = page > 0;
  const hasNext = page < totalPages - 1;

  const paginationControls = totalPages > 1 && (
    <div className="flex items-center justify-between pt-4">
      <p className="text-xs text-muted-foreground">
        Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, data.total)} of {data.total}
      </p>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={!hasPrev}
        >
          Previous
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setPage((p) => p + 1)}
          disabled={!hasNext}
        >
          Next
        </Button>
      </div>
    </div>
  );

  // Bulk action bar
  const bulkBar = selected.size > 0 && (
    <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-2 mb-3">
      <span className="text-xs font-medium text-primary">
        {selected.size} selected
      </span>
      <div className="flex gap-1 ml-auto">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="sm" className="text-xs h-7" />}
          >
            Move to...
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-lg">
            {PIPELINE_STATUSES.map((s) => {
              const cfg = STATUS_CONFIG[s];
              if (!cfg) return null;
              return (
                <DropdownMenuItem
                  key={s}
                  onClick={() => handleBulkStatusChange(s)}
                  className="text-[12px] rounded-md"
                >
                  <span className={cn("h-2 w-2 rounded-full mr-2", cfg.dot)} />
                  {cfg.label}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuItem
              onClick={() => handleBulkStatusChange("expired")}
              className="text-[12px] rounded-md text-muted-foreground"
            >
              <span className="h-2 w-2 rounded-full mr-2 bg-gray-400" />
              Expired
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => handleBulkStatusChange("declined")}
              className="text-[12px] rounded-md text-destructive"
            >
              <span className="h-2 w-2 rounded-full mr-2 bg-red-500" />
              Declined
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="ghost" size="sm" className="text-xs h-7" onClick={clearSelection}>
          <X className="h-3 w-3 mr-1" />
          Clear
        </Button>
      </div>
    </div>
  );

  // Select all / none toggle
  const selectAllToggle = data.items.length > 1 && viewMode === "list" && (
    <div className="flex items-center gap-2 mb-2">
      <button
        onClick={selected.size === data.items.length ? clearSelection : selectAll}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        {selected.size === data.items.length ? (
          <CheckSquare className="h-3.5 w-3.5 text-primary" />
        ) : (
          <Square className="h-3.5 w-3.5" />
        )}
        {selected.size === data.items.length ? "Deselect all" : "Select all"}
      </button>
    </div>
  );

  if (viewMode === "kanban") {
    return (
      <div>
        {bulkBar}
        <KanbanView
          grouped={grouped}
          selected={selected}
          onToggleSelect={toggleSelect}
          onStatusChange={(id, status) =>
            updateStatus.mutate({ requestId: id, status })
          }
        />
        {paginationControls}
      </div>
    );
  }

  return (
    <div>
      {selectAllToggle}
      {bulkBar}
      <ListView
        items={data.items}
        selected={selected}
        onToggleSelect={toggleSelect}
        onStatusChange={(id, status) =>
          updateStatus.mutate({ requestId: id, status })
        }
      />
      {paginationControls}
    </div>
  );
}

function KanbanView({
  grouped,
  selected,
  onToggleSelect,
  onStatusChange,
}: {
  grouped: Record<string, ReferralRequest[]>;
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onStatusChange: (id: string, status: string) => void;
}) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-4 -mx-4 px-4 sm:-mx-6 sm:px-6">
      {PIPELINE_STATUSES.map((status) => {
        const config = STATUS_CONFIG[status];
        if (!config) return null;
        const items = grouped[status] || [];

        return (
          <div key={status} className="w-[260px] shrink-0 flex flex-col">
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
            <div className="mt-2 space-y-2 min-h-[100px]">
              {items.map((req) => (
                <KanbanCard
                  key={req.id}
                  request={req}
                  isSelected={selected.has(req.id)}
                  onToggleSelect={() => onToggleSelect(req.id)}
                  onStatusChange={(newStatus) => onStatusChange(req.id, newStatus)}
                />
              ))}
              {items.length === 0 && (
                <div className="flex items-center justify-center h-[80px] rounded-xl border border-dashed border-border/40 text-[11px] text-muted-foreground/50">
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
  request,
  isSelected,
  onToggleSelect,
  onStatusChange,
}: {
  request: ReferralRequest;
  isSelected: boolean;
  onToggleSelect: () => void;
  onStatusChange: (status: string) => void;
}) {
  const config = STATUS_CONFIG[request.status] || STATUS_CONFIG.identified;
  const transitions = VALID_TRANSITIONS[request.status] || [];

  return (
    <Link
      href={`/referrals/requests/${request.id}`}
      className={cn(
        "group block rounded-xl border bg-card p-3 transition-all duration-150 hover:shadow-md hover:border-border",
        isSelected ? "border-primary ring-1 ring-primary/30" : "border-border/50"
      )}
    >
      {/* Contact + Menu */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleSelect(); }}
            className="shrink-0"
          >
            {isSelected ? (
              <CheckSquare className="h-4 w-4 text-primary" />
            ) : (
              <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold", config.bg, config.color)}>
                {(request.contact_name || request.target_company).charAt(0).toUpperCase()}
              </div>
            )}
          </button>
          <div className="min-w-0">
            {request.contact_name && (
              <p className="text-[12px] font-semibold truncate leading-tight">
                {request.contact_name}
              </p>
            )}
            <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
              <Building2 className="h-2.5 w-2.5 shrink-0" />
              {request.target_company}
            </p>
          </div>
        </div>
        {transitions.length > 0 && (
          <div onClick={(e) => e.preventDefault()}>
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
          </div>
        )}
      </div>

      {/* Role */}
      {request.target_role_title && (
        <p className="mt-1.5 text-[11px] text-muted-foreground truncate">
          {request.target_role_title}
        </p>
      )}

      {/* Follow-up */}
      {request.next_follow_up_at && request.status === "message_sent" && (
        <div className="mt-2 flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400 font-medium">
          <Clock className="h-2.5 w-2.5" />
          Follow up {formatTimeAgo(request.next_follow_up_at)}
        </div>
      )}

      {/* Warmth score */}
      {request.warmth_score != null && (
        <div className="mt-2 flex items-center justify-end">
          <span className={cn(
            "text-[10px] font-bold rounded-md px-1.5 py-0.5",
            request.warmth_score >= 70 ? "bg-green-50 dark:bg-green-950/30 text-green-600 dark:text-green-400" :
            request.warmth_score >= 40 ? "bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400" :
            "bg-muted/60 text-muted-foreground"
          )}>
            {request.warmth_score >= 70 ? "Hot" : request.warmth_score >= 40 ? "Warm" : "Cool"} ({Math.round(request.warmth_score)})
          </span>
        </div>
      )}
    </Link>
  );
}

function ListView({
  items,
  selected,
  onToggleSelect,
  onStatusChange,
}: {
  items: ReferralRequest[];
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onStatusChange: (id: string, status: string) => void;
}) {
  return (
    <div className="space-y-2">
      {items.map((req) => (
        <Link
          key={req.id}
          href={`/referrals/requests/${req.id}`}
          className={cn(
            "group flex items-center gap-3 rounded-xl border bg-card p-3 sm:p-3.5 transition-all duration-150 hover:border-border hover:shadow-sm",
            selected.has(req.id) ? "border-primary ring-1 ring-primary/30" : "border-border/50"
          )}
        >
          <button
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleSelect(req.id); }}
            className="shrink-0"
          >
            {selected.has(req.id) ? (
              <CheckSquare className="h-5 w-5 text-primary" />
            ) : (
              <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg text-[11px] font-bold", STATUS_CONFIG[req.status]?.bg, STATUS_CONFIG[req.status]?.color)}>
                {(req.contact_name || req.target_company).charAt(0).toUpperCase()}
              </div>
            )}
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {req.contact_name && (
                <p className="text-[13px] font-semibold truncate">{req.contact_name}</p>
              )}
              <Badge
                variant="outline"
                className={cn("shrink-0 rounded-md text-[9px] font-bold uppercase tracking-wider px-1.5 py-0 border-transparent", STATUS_CONFIG[req.status]?.bg, STATUS_CONFIG[req.status]?.color)}
              >
                {STATUS_CONFIG[req.status]?.label}
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5">
              <span className="flex items-center gap-1 truncate">
                <Building2 className="h-3 w-3 shrink-0" />
                {req.target_company}
              </span>
              {req.target_role_title && (
                <>
                  <span className="text-border/60">|</span>
                  <span className="truncate">{req.target_role_title}</span>
                </>
              )}
            </div>
          </div>
          {transitions(req.status).length > 0 && (
            <div onClick={(e) => e.preventDefault()}>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0 rounded-md opacity-0 group-hover:opacity-100 transition-opacity" />}
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-lg">
                  {transitions(req.status).map((target) => {
                    const targetConfig = STATUS_CONFIG[target];
                    if (!targetConfig) return null;
                    return (
                      <DropdownMenuItem
                        key={target}
                        onClick={() => onStatusChange(req.id, target)}
                        className="text-[12px] rounded-md"
                      >
                        <span className={cn("h-2 w-2 rounded-full mr-2", targetConfig.dot)} />
                        {targetConfig.label}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </Link>
      ))}
    </div>
  );
}

function transitions(status: string): string[] {
  return VALID_TRANSITIONS[status] || [];
}
