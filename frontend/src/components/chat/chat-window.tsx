"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ChatMessage } from "@/components/chat/chat-message";
import { ContextPicker, type CoachContext } from "@/components/chat/context-picker";
import { useSendMessage, useCoachSession } from "@/hooks/use-coach";
import { Send, Square, Sparkles } from "lucide-react";
import type { ChatMessage as ChatMessageType } from "@/types/chat";

interface ChatWindowProps {
  sessionId: string | null;
  onSessionCreated?: (sessionId: string) => void;
  initialContext?: CoachContext;
  companySlug?: string;
  jobId?: string;
}

export function ChatWindow({
  sessionId,
  onSessionCreated,
  initialContext = "general",
  companySlug,
  jobId,
}: ChatWindowProps) {
  const [input, setInput] = useState("");
  const [context, setContext] = useState<CoachContext>(initialContext);
  const [localMessages, setLocalMessages] = useState<ChatMessageType[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { send, abort, isStreaming, streamedContent, sessionId: newSessionId } =
    useSendMessage();
  const { data: session } = useCoachSession(sessionId || undefined);

  // Combine stored messages with local optimistic messages
  const storedMessages = session?.messages || [];
  const allMessages = [...storedMessages, ...localMessages];

  // When a new session is created via streaming, notify parent
  useEffect(() => {
    if (newSessionId && !sessionId) {
      onSessionCreated?.(newSessionId);
    }
  }, [newSessionId, sessionId, onSessionCreated]);

  // When stored messages update, clear local messages (they're now persisted)
  useEffect(() => {
    if (storedMessages.length > 0 && localMessages.length > 0) {
      setLocalMessages([]);
    }
  }, [storedMessages.length]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [allMessages.length, streamedContent]);

  const handleSend = useCallback(async () => {
    const message = input.trim();
    if (!message || isStreaming) return;

    setInput("");

    // Optimistically add user message to local state
    const optimisticMsg: ChatMessageType = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: message,
      created_at: new Date().toISOString(),
    };
    setLocalMessages((prev) => [...prev, optimisticMsg]);

    await send({
      message,
      session_id: sessionId || newSessionId || undefined,
      context,
      company_slug: companySlug,
      job_id: jobId,
    });
  }, [input, isStreaming, sessionId, newSessionId, context, companySlug, jobId, send]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const hasMessages = allMessages.length > 0 || isStreaming;

  return (
    <div className="flex h-full flex-col">
      {/* Context picker at top */}
      <div className="border-b border-border/50 px-4 py-3">
        <ContextPicker
          value={context}
          onChange={setContext}
          disabled={isStreaming || allMessages.length > 0}
        />
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto">
        {!hasMessages ? (
          <div className="flex flex-col items-center justify-center h-full px-4 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5">
              <Sparkles className="h-7 w-7 text-primary/60" />
            </div>
            <h3 className="mt-5 text-lg font-semibold">Career Coach</h3>
            <p className="mt-1.5 max-w-sm text-[13px] text-muted-foreground leading-relaxed">
              Ask me anything about your career, interview prep, salary
              negotiation, or resume optimization for the Indian job market.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg">
              {getSuggestedPrompts(context).map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => {
                    setInput(prompt);
                    textareaRef.current?.focus();
                  }}
                  className="rounded-xl border border-border/50 bg-muted/30 px-3 py-2.5 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="py-4 space-y-1">
            {allMessages.map((msg) => (
              <ChatMessage
                key={msg.id}
                role={msg.role}
                content={msg.content}
              />
            ))}

            {/* Streaming response */}
            {isStreaming && streamedContent && (
              <ChatMessage
                role="assistant"
                content={streamedContent}
                isStreaming
              />
            )}

            {/* Streaming indicator when no content yet */}
            {isStreaming && !streamedContent && (
              <div className="flex gap-3 px-4 py-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Sparkles className="h-4 w-4 animate-pulse" />
                </div>
                <div className="rounded-2xl bg-muted/60 px-4 py-2.5 rounded-bl-md">
                  <div className="flex gap-1">
                    <span className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:0ms]" />
                    <span className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:150ms]" />
                    <span className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="border-t border-border/50 p-4">
        <div className="flex gap-2 items-end">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask your career coach..."
            className="min-h-[44px] max-h-32 resize-none rounded-xl"
            rows={1}
            disabled={isStreaming}
          />
          {isStreaming ? (
            <Button
              onClick={abort}
              variant="outline"
              size="icon"
              className="h-11 w-11 shrink-0 rounded-xl"
            >
              <Square className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              onClick={handleSend}
              disabled={!input.trim()}
              size="icon"
              className="h-11 w-11 shrink-0 rounded-xl"
            >
              <Send className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function getSuggestedPrompts(context: CoachContext): string[] {
  const prompts: Record<CoachContext, string[]> = {
    general: [
      "How do I transition from service to product companies?",
      "What skills should I learn for a 20+ LPA role?",
      "Should I do an MBA or focus on tech skills?",
      "How important are certifications for job switches?",
    ],
    interview_prep: [
      "What are common system design questions for SDE-2?",
      "How should I prepare for an HR round?",
      "What behavioral questions should I expect?",
      "How to answer 'Why do you want to leave?'",
    ],
    salary_negotiation: [
      "How do I negotiate my first offer as a fresher?",
      "Should I reveal my current CTC during negotiation?",
      "How to evaluate ESOP offers from startups?",
      "What is a fair hike percentage for a job switch?",
    ],
    resume_review: [
      "How do I optimize my resume for Naukri?",
      "What should a fresher's resume look like?",
      "How to quantify impact in experience bullets?",
      "Should I include a photo on my resume?",
    ],
    campus_placement: [
      "How should I prepare for TCS NQT?",
      "What DSA topics are most asked in campus placements?",
      "How to crack aptitude rounds — any shortcuts?",
      "What should I say in 'Tell me about yourself' as a fresher?",
    ],
  };

  return prompts[context] || prompts.general;
}
