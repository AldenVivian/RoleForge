"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogOverlay,
  DialogPortal,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Briefcase,
  Building2,
  Search,
  Users,
  BarChart3,
  MessageSquare,
  FileText,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CommandItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ElementType;
  href: string;
  category: string;
}

const STATIC_COMMANDS: CommandItem[] = [
  { id: "dashboard", label: "Dashboard", description: "Main overview", icon: Sparkles, href: "/dashboard", category: "Pages" },
  { id: "jobs", label: "Jobs", description: "Browse job listings", icon: Briefcase, href: "/jobs", category: "Pages" },
  { id: "referrals", label: "Referral Pipeline", description: "Track referral requests", icon: Users, href: "/referrals", category: "Pages" },
  { id: "discover", label: "Discover Referrals", description: "Find referral paths", icon: Search, href: "/referrals/discover", category: "Pages" },
  { id: "connections", label: "Connections", description: "Manage imported connections", icon: Users, href: "/referrals/connections", category: "Pages" },
  { id: "import", label: "Import Connections", description: "Upload LinkedIn CSV", icon: FileText, href: "/referrals/connections/import", category: "Pages" },
  { id: "community", label: "Community Referrers", description: "Browse community", icon: Users, href: "/referrals/community", category: "Pages" },
  { id: "analytics", label: "Referral Analytics", description: "Conversion metrics", icon: BarChart3, href: "/referrals/analytics", category: "Pages" },
  { id: "applications", label: "Applications", description: "Track applications", icon: Briefcase, href: "/applications", category: "Pages" },
  { id: "companies", label: "Companies", description: "Company insights", icon: Building2, href: "/companies", category: "Pages" },
  { id: "coach", label: "Career Coach", description: "AI career guidance", icon: MessageSquare, href: "/coach", category: "Pages" },
  { id: "profile", label: "Profile", description: "Edit your profile", icon: Users, href: "/profile", category: "Pages" },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();

  // Keyboard shortcut
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const filtered = query.trim()
    ? STATIC_COMMANDS.filter(
        (cmd) =>
          cmd.label.toLowerCase().includes(query.toLowerCase()) ||
          (cmd.description || "").toLowerCase().includes(query.toLowerCase())
      )
    : STATIC_COMMANDS;

  // Reset selection when query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const navigate = useCallback(
    (href: string) => {
      setOpen(false);
      setQuery("");
      router.push(href);
    },
    [router]
  );

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && filtered[selectedIndex]) {
      e.preventDefault();
      navigate(filtered[selectedIndex].href);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  // Group by category
  const groups: Record<string, CommandItem[]> = {};
  for (const item of filtered) {
    if (!groups[item.category]) groups[item.category] = [];
    groups[item.category].push(item);
  }

  let flatIndex = 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-md p-0 gap-0 overflow-hidden"
      >
        {/* Search input */}
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search pages, jobs, companies..."
            className="flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground/50"
            autoFocus
          />
          <kbd className="hidden sm:inline-flex h-5 items-center rounded border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[300px] overflow-y-auto p-1">
          {filtered.length === 0 && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No results for &ldquo;{query}&rdquo;
            </div>
          )}

          {Object.entries(groups).map(([category, items]) => (
            <div key={category}>
              <p className="px-2 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">
                {category}
              </p>
              {items.map((item) => {
                const idx = flatIndex++;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigate(item.href)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition-colors",
                      idx === selectedIndex
                        ? "bg-primary/10 text-primary"
                        : "text-foreground hover:bg-muted/50"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 opacity-60" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[13px]">{item.label}</p>
                      {item.description && (
                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.description}
                        </p>
                      )}
                    </div>
                    <ArrowRight className="h-3 w-3 shrink-0 opacity-30" />
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
