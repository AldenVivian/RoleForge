"use client";

import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SlidersHorizontal, X, Search } from "lucide-react";
import type { JobFilters as JobFiltersType } from "@/types/job";

const CITIES = [
  "Bangalore",
  "Mumbai",
  "Delhi NCR",
  "Hyderabad",
  "Pune",
  "Chennai",
  "Kolkata",
  "Ahmedabad",
];

interface JobFiltersProps {
  filters: JobFiltersType;
  onChange: (filters: JobFiltersType) => void;
  total?: number;
}

function FilterContent({ filters, onChange, total }: JobFiltersProps) {
  const update = useCallback(
    (patch: Partial<JobFiltersType>) => onChange({ ...filters, ...patch }),
    [filters, onChange]
  );

  const activeCount = Object.values(filters).filter(
    (v) => v != null && v !== "" && v !== false
  ).length;

  const clearAll = () =>
    onChange({
      search: undefined,
      location: undefined,
      salary_min_lpa: undefined,
      salary_max_lpa: undefined,
      experience_min: undefined,
      experience_max: undefined,
      is_remote: undefined,
      is_fresher: undefined,
    });

  return (
    <div className="space-y-5">
      {/* Search */}
      <div className="space-y-1.5">
        <Label htmlFor="search" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
          Search
        </Label>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground/50" />
          <Input
            id="search"
            placeholder="Job title, company..."
            value={filters.search ?? ""}
            onChange={(e) => update({ search: e.target.value || undefined })}
            className="pl-8 h-9 text-[13px]"
          />
        </div>
      </div>

      {/* Location */}
      <div className="space-y-2">
        <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
          Location
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {CITIES.map((city) => (
            <button
              key={city}
              className={`inline-flex items-center rounded-md px-2.5 py-1 text-[12px] font-medium transition-all ${
                filters.location === city
                  ? "bg-foreground text-background"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted"
              }`}
              onClick={() =>
                update({ location: filters.location === city ? undefined : city })
              }
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* Salary */}
      <div className="space-y-2">
        <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
          Salary (LPA)
        </Label>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            placeholder="Min"
            inputMode="numeric"
            value={filters.salary_min_lpa ?? ""}
            onChange={(e) =>
              update({ salary_min_lpa: e.target.value ? Number(e.target.value) : undefined })
            }
            className="w-full h-9 text-[13px]"
          />
          <span className="text-[11px] text-muted-foreground shrink-0">to</span>
          <Input
            type="number"
            placeholder="Max"
            inputMode="numeric"
            value={filters.salary_max_lpa ?? ""}
            onChange={(e) =>
              update({ salary_max_lpa: e.target.value ? Number(e.target.value) : undefined })
            }
            className="w-full h-9 text-[13px]"
          />
        </div>
      </div>

      {/* Experience */}
      <div className="space-y-2">
        <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
          Experience (years)
        </Label>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            placeholder="Min"
            inputMode="numeric"
            value={filters.experience_min ?? ""}
            onChange={(e) =>
              update({ experience_min: e.target.value ? Number(e.target.value) : undefined })
            }
            className="w-full h-9 text-[13px]"
          />
          <span className="text-[11px] text-muted-foreground shrink-0">to</span>
          <Input
            type="number"
            placeholder="Max"
            inputMode="numeric"
            value={filters.experience_max ?? ""}
            onChange={(e) =>
              update({ experience_max: e.target.value ? Number(e.target.value) : undefined })
            }
            className="w-full h-9 text-[13px]"
          />
        </div>
      </div>

      {/* Fresher Jobs — prominent toggle */}
      <div className="space-y-2">
        <button
          className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-all border ${
            filters.is_fresher
              ? "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/50 text-blue-700 dark:text-blue-300"
              : "bg-card border-border/60 text-muted-foreground hover:bg-muted/30"
          }`}
          onClick={() => update({ is_fresher: filters.is_fresher ? undefined : true })}
        >
          <span className="text-base">🎓</span>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] font-semibold">Fresher Jobs</p>
            <p className="text-[10px] opacity-70">0-1 years experience</p>
          </div>
          <div
            className={`h-4 w-4 rounded-full border-2 flex items-center justify-center transition-colors ${
              filters.is_fresher
                ? "border-blue-600 bg-blue-600"
                : "border-muted-foreground/30"
            }`}
          >
            {filters.is_fresher && (
              <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 text-white fill-current">
                <path d="M10 3L4.5 8.5L2 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
        </button>
      </div>

      {/* Work Type */}
      <div className="space-y-2">
        <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60">
          Work Type
        </Label>
        <div className="flex flex-wrap gap-1.5">
          <button
            className={`inline-flex items-center rounded-md px-2.5 py-1 text-[12px] font-medium transition-all ${
              filters.is_remote
                ? "bg-green-600 text-white"
                : "bg-muted/60 text-muted-foreground hover:bg-muted"
            }`}
            onClick={() => update({ is_remote: filters.is_remote ? undefined : true })}
          >
            Remote
          </button>
        </div>
      </div>

      {/* Clear / Count */}
      <div className="flex items-center justify-between border-t border-border/60 pt-4">
        {activeCount > 0 && (
          <Button variant="ghost" size="sm" onClick={clearAll} className="h-7 text-[12px] px-2">
            <X className="h-3 w-3 mr-1" />
            Clear ({activeCount})
          </Button>
        )}
        {total != null && (
          <p className="text-[12px] text-muted-foreground ml-auto" aria-live="polite">
            {total} job{total !== 1 ? "s" : ""}
          </p>
        )}
      </div>
    </div>
  );
}

export function JobFiltersSidebar(props: JobFiltersProps) {
  return (
    <aside className="hidden lg:block w-[260px] shrink-0">
      <div className="sticky top-[72px] rounded-lg border border-border/60 bg-card p-4">
        <h2 className="text-[13px] font-semibold mb-4">Filters</h2>
        <FilterContent {...props} />
      </div>
    </aside>
  );
}

export function JobFiltersSheet(props: JobFiltersProps) {
  const activeCount = Object.values(props.filters).filter(
    (v) => v != null && v !== "" && v !== false
  ).length;

  return (
    <div className="lg:hidden fixed bottom-20 right-4 z-40 md:bottom-6 md:right-6">
      <Sheet>
        <SheetTrigger className="inline-flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg h-12 w-12 p-0 relative transition-transform hover:scale-105 active:scale-95">
          <SlidersHorizontal className="h-4 w-4" />
          {activeCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-[10px] rounded-full h-4 w-4 flex items-center justify-center font-bold">
              {activeCount}
            </span>
          )}
          <span className="sr-only">Open filters</span>
        </SheetTrigger>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-xl">
          <SheetHeader>
            <SheetTitle className="text-[15px]">Filter Jobs</SheetTitle>
          </SheetHeader>
          <div className="mt-4 pb-6">
            <FilterContent {...props} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export function ActiveFilterChips({
  filters,
  onChange,
}: {
  filters: JobFiltersType;
  onChange: (filters: JobFiltersType) => void;
}) {
  const chips: { label: string; onRemove: () => void }[] = [];

  if (filters.search) {
    chips.push({
      label: `"${filters.search}"`,
      onRemove: () => onChange({ ...filters, search: undefined }),
    });
  }
  if (filters.location) {
    chips.push({
      label: filters.location,
      onRemove: () => onChange({ ...filters, location: undefined }),
    });
  }
  if (filters.salary_min_lpa != null || filters.salary_max_lpa != null) {
    const label =
      filters.salary_min_lpa != null && filters.salary_max_lpa != null
        ? `₹${filters.salary_min_lpa}-${filters.salary_max_lpa} LPA`
        : filters.salary_min_lpa != null
          ? `₹${filters.salary_min_lpa}+ LPA`
          : `Up to ₹${filters.salary_max_lpa} LPA`;
    chips.push({
      label,
      onRemove: () =>
        onChange({ ...filters, salary_min_lpa: undefined, salary_max_lpa: undefined }),
    });
  }
  if (filters.experience_min != null || filters.experience_max != null) {
    const label =
      filters.experience_min != null && filters.experience_max != null
        ? `${filters.experience_min}-${filters.experience_max} yrs`
        : filters.experience_min != null
          ? `${filters.experience_min}+ yrs`
          : `Up to ${filters.experience_max} yrs`;
    chips.push({
      label,
      onRemove: () =>
        onChange({ ...filters, experience_min: undefined, experience_max: undefined }),
    });
  }
  if (filters.is_remote) {
    chips.push({
      label: "Remote",
      onRemove: () => onChange({ ...filters, is_remote: undefined }),
    });
  }
  if (filters.is_fresher) {
    chips.push({
      label: "Fresher",
      onRemove: () => onChange({ ...filters, is_fresher: undefined }),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((chip) => (
        <button
          key={chip.label}
          className="inline-flex items-center gap-1 rounded-md bg-primary/8 px-2.5 py-1 text-[12px] font-medium text-primary transition-colors hover:bg-primary/15"
          onClick={chip.onRemove}
        >
          {chip.label}
          <X className="h-3 w-3" />
          <span className="sr-only">Remove {chip.label} filter</span>
        </button>
      ))}
    </div>
  );
}
