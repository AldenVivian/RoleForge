"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Building2, Star, TrendingUp, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CompanySummary } from "@/types/company";

interface CompanyCardProps {
  company: CompanySummary;
}

export function CompanyCard({ company }: CompanyCardProps) {
  const slug = company.slug || company.name_normalized.replace(/\s+/g, "-");

  return (
    <Link
      href={`/companies/${slug}`}
      className="group block rounded-2xl border border-border/50 bg-card p-4 sm:p-5 transition-all duration-150 hover:border-border hover:shadow-md"
    >
      <div className="flex items-start gap-3.5">
        {/* Company avatar */}
        <div className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground font-bold text-base">
          {company.name.charAt(0).toUpperCase()}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-semibold leading-snug group-hover:text-primary transition-colors truncate">
            {company.name}
          </h3>

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            {company.glassdoor_rating != null && (
              <span className="flex items-center gap-1">
                <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                <span className="font-medium text-foreground">
                  {Number(company.glassdoor_rating).toFixed(1)}
                </span>
              </span>
            )}

            {company.industry && (
              <span className="flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {company.industry}
              </span>
            )}

            {company.employee_count_range && (
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {company.employee_count_range}
              </span>
            )}
          </div>

          {company.hiring_activity && (
            <div className="mt-2.5">
              <HiringActivityBadge activity={company.hiring_activity} />
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

function HiringActivityBadge({ activity }: { activity: string }) {
  const config: Record<string, { label: string; variant: "default" | "secondary" | "outline" }> = {
    high: { label: "Actively hiring", variant: "default" },
    medium: { label: "Moderate hiring", variant: "secondary" },
    low: { label: "Limited hiring", variant: "outline" },
  };

  const { label, variant } = config[activity] || config.low;

  return (
    <Badge variant={variant} className="rounded-full text-[10px] font-medium">
      <TrendingUp className="h-3 w-3 mr-1" />
      {label}
    </Badge>
  );
}
