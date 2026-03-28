"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApplicationPipeline } from "@/components/applications/application-pipeline";
import { useApplicationStats } from "@/hooks/use-applications";
import {
  ClipboardList,
  Send,
  Clock,
  TrendingUp,
  LayoutGrid,
  List,
} from "lucide-react";
import type { ApplicationStatus } from "@/types/application";

const TAB_FILTERS: { label: string; value: string; status?: ApplicationStatus }[] = [
  { label: "All", value: "all" },
  { label: "Saved", value: "saved", status: "saved" },
  { label: "Applied", value: "applied", status: "applied" },
  { label: "Referred", value: "referred", status: "referred" },
  { label: "Interview", value: "interview", status: "interview" },
  { label: "Offer", value: "offer", status: "offer" },
  { label: "Rejected", value: "rejected", status: "rejected" },
];

export default function ApplicationsPage() {
  const [activeTab, setActiveTab] = useState("all");
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const { data: stats, isLoading: statsLoading } = useApplicationStats();

  const activeFilter = TAB_FILTERS.find((t) => t.value === activeTab);
  const statusFilter = activeFilter?.status;

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Applications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track every application from saved to offer
          </p>
        </div>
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

      {/* Stats row + projected info */}
      <div className="flex items-center gap-6 text-sm">
        <div className="flex items-center gap-4">
          <StatInline
            label="Total"
            value={stats?.total}
            loading={statsLoading}
          />
          <span className="text-border/60">|</span>
          <StatInline
            label="Applied This Week"
            value={stats?.applied_this_week}
            loading={statsLoading}
          />
          <span className="text-border/60">|</span>
          <StatInline
            label="Interviews"
            value={stats?.interviews_scheduled}
            loading={statsLoading}
          />
          <span className="hidden sm:inline text-border/60">|</span>
          <StatInline
            label="Response Rate"
            value={stats?.response_rate != null ? `${stats.response_rate}%` : "--"}
            loading={statsLoading}
            className="hidden sm:flex"
          />
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {TAB_FILTERS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
              activeTab === tab.value
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            }`}
          >
            {tab.label}
            {stats && tab.status && stats.by_status[tab.status] ? (
              <span className="ml-1 font-bold">{stats.by_status[tab.status]}</span>
            ) : null}
          </button>
        ))}
      </div>

      {/* Pipeline */}
      <ApplicationPipeline statusFilter={statusFilter} viewMode={viewMode} />
    </div>
  );
}

function StatInline({
  label,
  value,
  loading,
  className,
}: {
  label: string;
  value: number | string | undefined;
  loading: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-1.5 ${className || ""}`}>
      <span className="text-[12px] text-muted-foreground">{label}:</span>
      {loading ? (
        <Skeleton className="h-4 w-6 rounded" />
      ) : (
        <span className="text-[13px] font-bold">{value ?? 0}</span>
      )}
    </div>
  );
}
