"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { createClient } from "@/lib/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  LogOut,
  User,
  Sun,
  Moon,
  Sparkles,
  Search,
  Bell,
  Mail,
  Settings,
  Globe,
} from "lucide-react";

interface HeaderProps {
  userEmail?: string;
  userName?: string;
}

export function Header({ userEmail, userName }: HeaderProps) {
  const router = useRouter();
  const supabase = createClient();
  const { theme, setTheme } = useTheme();

  const initials = userName
    ? userName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : userEmail?.charAt(0).toUpperCase() || "U";

  const displayName = userName || userEmail?.split("@")[0] || "User";

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border/50 bg-card/80 backdrop-blur-md px-4 sm:px-6">
      {/* Mobile: logo */}
      <div className="flex items-center gap-2.5 md:hidden">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Sparkles className="h-4 w-4" />
        </div>
        <span className="text-sm font-bold tracking-tight">RoleForge</span>
      </div>

      {/* Desktop: search bar — opens command palette */}
      <div className="hidden md:flex items-center">
        <button
          onClick={() => {
            // Dispatch Ctrl+K to open the global command palette
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
          }}
          className="flex items-center gap-2.5 rounded-xl border border-border/50 bg-surface px-4 py-2 text-sm text-muted-foreground transition-colors hover:border-border hover:bg-muted/40 w-[300px]"
        >
          <Search className="h-4 w-4 text-muted-foreground/50" />
          <span className="flex-1 text-left text-[13px]">Search here...</span>
          <kbd className="hidden lg:inline-flex h-5 items-center gap-0.5 rounded-md border bg-background px-1.5 text-[10px] font-medium text-muted-foreground/50">
            <span className="text-xs">&#8984;</span>K
          </kbd>
        </button>
      </div>

      {/* Right section */}
      <div className="flex items-center gap-2">
        {/* Theme toggle — pill switch style */}
        <div className="hidden sm:flex items-center gap-1 rounded-full border border-border/50 bg-surface p-0.5">
          <button
            onClick={() => setTheme("light")}
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-all duration-200 ${
              theme !== "dark"
                ? "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400 shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setTheme("dark")}
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-all duration-200 ${
              theme === "dark"
                ? "bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400 shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Globe icon */}
        <button className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors">
          <Globe className="h-4 w-4" />
        </button>

        {/* Notification bell with count */}
        <button className="relative flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors">
          <Bell className="h-4 w-4" />
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
            1
          </span>
          <span className="sr-only">Notifications</span>
        </button>

        {/* Mail icon */}
        <button className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors">
          <Mail className="h-4 w-4" />
        </button>

        {/* Divider */}
        <div className="mx-1 h-8 w-px bg-border/50" />

        {/* User section — name + avatar + settings */}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-xl p-1.5 outline-none transition-colors hover:bg-muted/40">
            <div className="hidden text-right sm:block">
              <p className="text-[13px] font-semibold leading-none text-foreground">{displayName}</p>
              <p className="text-[10px] text-nav-active leading-none mt-1 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-nav-active" />
                Online
              </p>
            </div>
            <Avatar className="h-9 w-9 ring-2 ring-border/30">
              <AvatarFallback className="bg-primary/10 text-primary text-[12px] font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <Settings className="hidden sm:block h-4 w-4 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 rounded-xl">
            <div className="flex items-center gap-2 px-2 py-2 sm:hidden">
              <div className="flex flex-col space-y-0.5">
                {userName && (
                  <p className="text-sm font-medium">{userName}</p>
                )}
                <p className="text-xs text-muted-foreground">{userEmail}</p>
              </div>
            </div>
            <DropdownMenuSeparator className="sm:hidden" />
            <DropdownMenuItem onClick={() => router.push("/profile")} className="rounded-lg text-[13px]">
              <User className="mr-2 h-4 w-4" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut} className="rounded-lg text-[13px] text-destructive focus:text-destructive">
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
