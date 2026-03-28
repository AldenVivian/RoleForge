"use client";

import { useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { ChatWindow } from "@/components/chat/chat-window";
import { useCoachSessions, useDeleteSession } from "@/hooks/use-coach";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  MessageSquare,
  Plus,
  Trash2,
  Menu,
  GraduationCap,
  IndianRupee,
  FileText,
} from "lucide-react";
import type { CoachContext } from "@/components/chat/context-picker";

const contextIcons: Record<string, React.ElementType> = {
  general: MessageSquare,
  interview_prep: GraduationCap,
  salary_negotiation: IndianRupee,
  resume_review: FileText,
};

export default function CoachPage() {
  const searchParams = useSearchParams();
  const initialContext =
    (searchParams.get("context") as CoachContext) || "general";
  const companySlug = searchParams.get("company") || undefined;
  const jobId = searchParams.get("job_id") || undefined;

  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const { data: sessions, isLoading: sessionsLoading } = useCoachSessions();
  const { mutate: deleteSession } = useDeleteSession();

  const handleNewChat = useCallback(() => {
    setActiveSessionId(null);
  }, []);

  const handleSessionCreated = useCallback((sessionId: string) => {
    setActiveSessionId(sessionId);
  }, []);

  const handleDeleteSession = useCallback(
    (sessionId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      deleteSession(sessionId);
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
      }
    },
    [deleteSession, activeSessionId]
  );

  const sessionsList = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
        <h2 className="text-sm font-semibold">Sessions</h2>
        <Button
          onClick={handleNewChat}
          variant="ghost"
          size="sm"
          className="h-8 rounded-lg"
        >
          <Plus className="h-4 w-4 mr-1" />
          New
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {sessionsLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))
        ) : !sessions || sessions.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center px-4">
            <MessageSquare className="h-8 w-8 text-muted-foreground/40" />
            <p className="mt-3 text-xs text-muted-foreground">
              No conversations yet
            </p>
          </div>
        ) : (
          sessions.map((session) => {
            const Icon = contextIcons[session.context] || MessageSquare;
            const isActive = activeSessionId === session.id;

            return (
              <button
                key={session.id}
                onClick={() => setActiveSessionId(session.id)}
                className={cn(
                  "group flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors",
                  isActive
                    ? "bg-primary/8 text-primary"
                    : "hover:bg-muted/60 text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">
                    {session.title || "New conversation"}
                  </p>
                  <p className="text-[10px] text-muted-foreground/60">
                    {new Date(session.updated_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                </div>
                <button
                  onClick={(e) => handleDeleteSession(session.id, e)}
                  className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-0 -mx-4 sm:-mx-6 lg:-mx-8">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex w-64 shrink-0 border-r border-border/50 bg-card/50">
        {sessionsList}
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile session toggle */}
        <div className="lg:hidden border-b border-border/50 px-4 py-2 flex items-center gap-2">
          <Sheet>
            <SheetTrigger className="inline-flex items-center gap-1.5 rounded-lg px-3 h-8 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
              <Menu className="h-4 w-4" />
              Sessions
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              {sessionsList}
            </SheetContent>
          </Sheet>
          <Button
            onClick={handleNewChat}
            variant="ghost"
            size="sm"
            className="h-8 rounded-lg ml-auto"
          >
            <Plus className="h-4 w-4 mr-1" />
            New Chat
          </Button>
        </div>

        <ChatWindow
          sessionId={activeSessionId}
          onSessionCreated={handleSessionCreated}
          initialContext={initialContext}
          companySlug={companySlug}
          jobId={jobId}
        />
      </div>
    </div>
  );
}
