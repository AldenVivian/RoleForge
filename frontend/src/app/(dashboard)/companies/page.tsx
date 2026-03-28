"use client";

import { useState } from "react";
import { Building2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CompanyCard } from "@/components/companies/company-card";
import { useCompanies } from "@/hooks/use-companies";

function CompanyCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border/50 bg-card p-4 sm:p-5 space-y-3">
      <div className="flex items-start gap-3.5">
        <Skeleton className="hidden sm:block h-11 w-11 rounded-xl" />
        <div className="space-y-2.5 flex-1">
          <Skeleton className="h-5 w-3/4 rounded-lg" />
          <div className="flex gap-2">
            <Skeleton className="h-4 w-16 rounded-lg" />
            <Skeleton className="h-4 w-24 rounded-lg" />
            <Skeleton className="h-4 w-20 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CompaniesPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const { data, isLoading } = useCompanies(debouncedSearch || undefined, page);
  const companies = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  // Simple debounce on search
  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(0);
    // Debounce 300ms
    const timer = setTimeout(() => setDebouncedSearch(value), 300);
    return () => clearTimeout(timer);
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Companies
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Explore company insights, interview experiences, and salary benchmarks
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Search companies..."
          className="pl-9 rounded-xl"
        />
      </div>

      {/* Company grid */}
      {isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <CompanyCardSkeleton key={i} />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/50 bg-muted/20 py-20">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5">
            <Building2 className="h-7 w-7 text-primary/60" />
          </div>
          <h3 className="mt-5 text-lg font-semibold">No companies found</h3>
          <p className="mt-1.5 max-w-sm text-center text-[13px] text-muted-foreground">
            {search
              ? "Try a different search term."
              : "Company data will appear here once scraped from Glassdoor and other sources."}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {companies.map((company) => (
              <CompanyCard key={company.id} company={company} />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1.5 mt-8">
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Previous
              </Button>
              <span className="px-3 text-sm text-muted-foreground">
                Page {page + 1} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
