"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useConnections, useConnectionStats, useDeleteConnections } from "@/hooks/use-referrals";
import {
  Search,
  Upload,
  Trash2,
  Building2,
  User,
  ChevronLeft,
  ChevronRight,
  Puzzle,
} from "lucide-react";
import { toast } from "sonner";

const PAGE_SIZE = 20;

export default function ConnectionsPage() {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const { data, isLoading } = useConnections(page, debouncedSearch || undefined);
  const { data: stats } = useConnectionStats();
  const deleteMutation = useDeleteConnections();

  // Simple debounce on search
  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(0);
    // Debounce 300ms
    const id = setTimeout(() => setDebouncedSearch(value), 300);
    return () => clearTimeout(id);
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync();
      toast.success("All connections deleted");
      setDeleteDialogOpen(false);
    } catch {
      toast.error("Failed to delete connections");
    }
  };

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Connections</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {stats
              ? `${stats.imported} connections imported, ${stats.companies_matched} matching companies with jobs`
              : "Manage your imported LinkedIn connections."}
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <DialogTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive"
                  disabled={!data || data.total === 0}
                />
              }
            >
              <Trash2 className="h-4 w-4 mr-1.5" />
              Delete All
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete all connections?</DialogTitle>
                <DialogDescription>
                  This will permanently remove all {data?.total || 0} imported
                  connections. You can re-import later.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDeleteDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                >
                  Delete All
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Link
            href="/referrals/connections/import"
            className={buttonVariants({ size: "sm" })}
          >
            <Upload className="h-4 w-4 mr-1.5" />
            Import CSV
          </Link>
        </div>
      </div>

      {/* Extension promo — show when user has few or no connections */}
      {(!data || data.total < 50) && !isLoading && (
        <Card className="rounded-xl border-primary/20 bg-primary/5">
          <CardContent className="flex items-start gap-4 py-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              <Puzzle className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">
                Sync automatically with our Chrome extension
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Install the RoleForge extension, navigate to your LinkedIn
                connections page, and click &quot;Sync&quot; — no CSV export needed.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, company, or title..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Connections list */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <Card className="rounded-xl border-dashed">
          <CardContent className="py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <User className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-sm font-medium">
              {search ? "No connections match your search" : "No connections imported yet"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {search
                ? "Try a different search term."
                : "Import your LinkedIn connections to start discovering referral paths."}
            </p>
            {!search && (
              <div className="flex items-center justify-center gap-2 mt-4">
                <Link
                  href="/referrals/connections/import"
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                  })}
                >
                  <Upload className="h-4 w-4 mr-1.5" />
                  Import CSV
                </Link>
                <span className="text-xs text-muted-foreground">or use the Chrome extension</span>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-1.5">
            {data.items.map((conn) => (
              <div
                key={conn.id}
                className="flex items-center gap-3 rounded-xl border p-3 hover:bg-muted/20 transition-colors"
              >
                {/* Avatar */}
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-sm">
                  {conn.first_name.charAt(0).toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {conn.first_name} {conn.last_name}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {conn.current_title && (
                      <span className="truncate">{conn.current_title}</span>
                    )}
                    {conn.current_company && (
                      <span className="flex items-center gap-1 shrink-0">
                        <Building2 className="h-3 w-3" />
                        {conn.current_company}
                      </span>
                    )}
                  </div>
                </div>

                {conn.location && (
                  <Badge
                    variant="outline"
                    className="text-[10px] shrink-0 hidden sm:inline-flex"
                  >
                    {conn.location}
                  </Badge>
                )}
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                Showing {page * PAGE_SIZE + 1}-
                {Math.min((page + 1) * PAGE_SIZE, data.total)} of {data.total}
              </p>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p - 1)}
                  disabled={page === 0}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page >= totalPages - 1}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
