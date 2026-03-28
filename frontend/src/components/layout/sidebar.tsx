"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Briefcase,
  Users,
  MessageSquare,
  Building2,
  UserCircle,
  ClipboardList,
  ChevronDown,
  ChevronLeft,
  Sparkles,
  MoreVertical,
} from "lucide-react";
import { useState } from "react";

interface NavSection {
  label: string;
  items: NavItemType[];
}

interface NavItemType {
  title: string;
  href: string;
  icon: React.ElementType;
  badge?: string;
  children?: { title: string; href: string }[];
}

const navSections: NavSection[] = [
  {
    label: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: "Job Search",
    items: [
      {
        title: "Jobs",
        href: "/jobs",
        icon: Briefcase,
        children: [
          { title: "Browse", href: "/jobs" },
          { title: "Matched", href: "/jobs?tab=matched" },
          { title: "Saved", href: "/jobs?tab=saved" },
        ],
      },
      {
        title: "Referrals",
        href: "/referrals",
        icon: Users,
        children: [
          { title: "Discover", href: "/referrals/discover" },
          { title: "Connections", href: "/referrals/connections" },
          { title: "Community", href: "/referrals/community" },
        ],
      },
      {
        title: "Applications",
        href: "/applications",
        icon: ClipboardList,
      },
    ],
  },
  {
    label: "Tools",
    items: [
      {
        title: "Career Coach",
        href: "/coach",
        icon: MessageSquare,
        badge: "AI",
      },
      {
        title: "Companies",
        href: "/companies",
        icon: Building2,
      },
      {
        title: "Profile",
        href: "/profile",
        icon: UserCircle,
      },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

  // Auto-expand the section whose child is active
  const activeParent = navSections
    .flatMap((s) => s.items)
    .find(
      (item) =>
        item.children &&
        (pathname === item.href || pathname.startsWith(item.href + "/"))
    );

  const effectiveExpanded = expandedItem ?? activeParent?.href ?? null;

  return (
    <aside
      className={cn(
        "hidden md:flex md:flex-col md:fixed md:inset-y-0 bg-sidebar border-r border-sidebar-border z-30 transition-all duration-300",
        collapsed ? "md:w-[72px]" : "md:w-[260px]"
      )}
    >
      {/* Logo area */}
      <div className="flex h-16 items-center justify-between px-4">
        <Link href="/dashboard" className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          {!collapsed && (
            <span className="text-base font-bold tracking-tight truncate text-foreground">
              RoleForge
            </span>
          )}
        </Link>
        {!collapsed ? (
          <button
            onClick={() => setCollapsed(true)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed(false)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <ChevronLeft className="h-4 w-4 rotate-180" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-5 overflow-y-auto">
        {navSections.map((section) => (
          <div key={section.label} className="space-y-1">
            {!collapsed && (
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50">
                {section.label}
              </p>
            )}
            {section.items.map((item) => {
              const isActive =
                pathname === item.href ||
                pathname.startsWith(item.href + "/");
              const isExpanded = effectiveExpanded === item.href;
              const hasChildren = item.children && item.children.length > 0;

              return (
                <div key={item.href}>
                  {/* Parent item */}
                  {hasChildren ? (
                    <button
                      onClick={() =>
                        setExpandedItem(isExpanded ? null : item.href)
                      }
                      title={collapsed ? item.title : undefined}
                      className={cn(
                        "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-200",
                        collapsed && "justify-center px-0",
                        isActive
                          ? "nav-active-gradient text-white shadow-sm"
                          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground"
                      )}
                    >
                      <item.icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
                          isActive ? "text-white" : "text-muted-foreground/70 group-hover:text-foreground"
                        )}
                      />
                      {!collapsed && (
                        <>
                          <span className="flex-1 text-left truncate">{item.title}</span>
                          {item.badge && (
                            <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[9px] font-bold uppercase">
                              {item.badge}
                            </span>
                          )}
                          <ChevronDown
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 transition-transform duration-200",
                              isExpanded && "rotate-180"
                            )}
                          />
                        </>
                      )}
                    </button>
                  ) : (
                    <Link
                      href={item.href}
                      title={collapsed ? item.title : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-200",
                        collapsed && "justify-center px-0",
                        isActive
                          ? "nav-active-gradient text-white shadow-sm"
                          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground"
                      )}
                    >
                      <item.icon
                        className={cn(
                          "h-[18px] w-[18px] shrink-0 transition-colors duration-150",
                          isActive ? "text-white" : "text-muted-foreground/70 group-hover:text-foreground"
                        )}
                      />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.title}</span>
                          {item.badge && (
                            <span
                              className={cn(
                                "rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase",
                                isActive
                                  ? "bg-white/20 text-white"
                                  : "bg-primary/10 text-primary"
                              )}
                            >
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  )}

                  {/* Children */}
                  {hasChildren && isExpanded && !collapsed && (
                    <div className="mt-1 ml-5 space-y-0.5 border-l-2 border-border/40 pl-4">
                      {item.children!.map((child) => {
                        const isChildActive = pathname === child.href;
                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            className={cn(
                              "block rounded-lg px-3 py-1.5 text-[12px] transition-colors duration-150",
                              isChildActive
                                ? "text-nav-active font-semibold"
                                : "text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {child.title}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Version footer */}
      {!collapsed && (
        <div className="border-t border-sidebar-border px-4 py-3">
          <p className="text-[10px] text-muted-foreground/40">
            RoleForge v0.1.0
          </p>
        </div>
      )}
    </aside>
  );
}

/**
 * Mobile bottom navigation bar.
 */
const mobileNavItems = [
  { title: "Home", href: "/dashboard", icon: LayoutDashboard },
  { title: "Jobs", href: "/jobs", icon: Briefcase },
  { title: "Referrals", href: "/referrals", icon: Users },
  { title: "Apps", href: "/applications", icon: ClipboardList },
  { title: "Profile", href: "/profile", icon: UserCircle },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border/60 bg-card/95 backdrop-blur-sm md:hidden">
      <div className="flex items-center justify-around py-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]">
        {mobileNavItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(item.href + "/");

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-medium transition-colors",
                isActive
                  ? "text-nav-active"
                  : "text-muted-foreground"
              )}
            >
              <item.icon
                className={cn(
                  "h-[18px] w-[18px]",
                  isActive
                    ? "text-nav-active"
                    : "text-muted-foreground/60"
                )}
              />
              {item.title}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
