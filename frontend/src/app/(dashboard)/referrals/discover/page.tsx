"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WarmthScoreBadge } from "@/components/referrals/warmth-score-badge";
import { Badge } from "@/components/ui/badge";
import { useDiscoverByCompany, useCreateReferralRequest } from "@/hooks/use-referrals";
import { Search, Users, Building2, ArrowRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import type { ReferralPath } from "@/types/referral";

const channelLabels: Record<string, string> = {
  linkedin_1st: "Your Network",
  linkedin_2nd: "Through Your Network",
  community: "Community Referrers",
};

export default function DiscoverPage() {
  const searchParams = useSearchParams();
  const initialCompany = searchParams.get("company") || "";
  const [query, setQuery] = useState(initialCompany);
  const [searchCompany, setSearchCompany] = useState(initialCompany);

  const { data, isLoading } = useDiscoverByCompany(
    searchCompany || undefined
  );
  const createRequest = useCreateReferralRequest();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchCompany(query.trim());
  };

  const handleRequestReferral = async (path: ReferralPath) => {
    try {
      await createRequest.mutateAsync({
        target_company: data?.company || searchCompany,
        referral_channel: path.channel,
        connection_id: path.connection_id || undefined,
        referrer_profile_id: path.referrer_profile_id || undefined,
        warmth_score: path.warmth.score,
        warmth_factors: { factors: path.warmth.factors },
      });
      toast.success("Referral request created");
    } catch (err) {
      toast.error("Failed to create referral request");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Discover Referral Paths
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Search for a company to find people who can refer you.
        </p>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2 max-w-lg">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search company (e.g., Google, TCS, Flipkart)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button type="submit" disabled={!query.trim()}>
          Search
        </Button>
      </form>

      {/* Results */}
      {isLoading && (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      )}

      {data && data.total_paths === 0 && (
        <Card className="rounded-xl border-dashed">
          <CardContent className="py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Users className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-sm font-medium">
              No referral paths to &ldquo;{searchCompany}&rdquo;
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Import more LinkedIn connections or check back later as community
              referrers join.
            </p>
          </CardContent>
        </Card>
      )}

      {data && data.total_paths > 0 && (
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">{data.company}</h2>
            <Badge variant="secondary" className="rounded-full">
              {data.total_paths} path{data.total_paths !== 1 && "s"}
            </Badge>
          </div>

          {/* Group by channel */}
          {(() => {
            const grouped: Record<string, ReferralPath[]> = {};
            for (const path of data.paths) {
              if (!grouped[path.channel]) grouped[path.channel] = [];
              grouped[path.channel].push(path);
            }

            return Object.entries(grouped).map(([channel, paths]) => (
              <Card key={channel} className="rounded-xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                    {channelLabels[channel] || channel} ({paths.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {paths.map((path, i) => (
                    <div
                      key={`${path.contact_name}-${i}`}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-sm">
                          {path.contact_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {path.contact_name}
                          </p>
                          {path.contact_title && (
                            <p className="text-xs text-muted-foreground truncate">
                              {path.contact_title}
                              {path.contact_company &&
                                ` at ${path.contact_company}`}
                            </p>
                          )}
                          {path.shared_signals.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {path.shared_signals.map((signal) => (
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
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => handleRequestReferral(path)}
                          disabled={createRequest.isPending}
                        >
                          <ArrowRight className="h-3 w-3 mr-1" />
                          Request
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ));
          })()}
        </div>
      )}
    </div>
  );
}
