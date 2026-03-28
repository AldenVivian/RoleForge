"use client";

import { useState, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  ChatSession,
  ChatSessionSummary,
  ChatRequest,
  SSEChunk,
} from "@/types/chat";
import { createClient } from "@/lib/supabase/client";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

async function getToken(): Promise<string | undefined> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token;
}

/**
 * List the current user's chat sessions.
 */
export function useCoachSessions() {
  return useQuery<ChatSessionSummary[]>({
    queryKey: ["coach-sessions"],
    queryFn: async () => {
      const token = await getToken();
      return api<ChatSessionSummary[]>("/coach/sessions", { token });
    },
    staleTime: 60 * 1000, // 1 minute
  });
}

/**
 * Fetch a single chat session with full message history.
 */
export function useCoachSession(sessionId: string | undefined) {
  return useQuery<ChatSession>({
    queryKey: ["coach-session", sessionId],
    queryFn: async () => {
      const token = await getToken();
      return api<ChatSession>(`/coach/sessions/${sessionId}`, { token });
    },
    enabled: !!sessionId,
  });
}

/**
 * Delete a chat session.
 */
export function useDeleteSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionId: string) => {
      const token = await getToken();
      return api(`/coach/sessions/${sessionId}`, {
        method: "DELETE",
        token,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coach-sessions"] });
    },
  });
}

/**
 * Send a message to the career coach and handle SSE streaming response.
 * Uses raw fetch instead of the api() wrapper to support streaming.
 */
export function useSendMessage() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamedContent, setStreamedContent] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const queryClient = useQueryClient();

  const send = useCallback(async (request: ChatRequest) => {
    setIsStreaming(true);
    setStreamedContent("");

    const token = await getToken();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(`${BACKEND_URL}/api/v1/coach/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      if (!response.ok) {
        const error = await response
          .json()
          .catch(() => ({ detail: response.statusText }));
        throw new Error(error.detail || `API error: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Parse SSE events from buffer
        const lines = buffer.split("\n");
        buffer = lines.pop() || ""; // Keep incomplete line in buffer

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;

          try {
            const chunk: SSEChunk = JSON.parse(jsonStr);

            if (chunk.done) {
              if (chunk.session_id) {
                setSessionId(chunk.session_id);
              }
            } else if (chunk.content) {
              fullContent += chunk.content;
              setStreamedContent(fullContent);
            }
          } catch {
            // Skip malformed JSON
          }
        }
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
      // Invalidate session queries to pick up new messages
      queryClient.invalidateQueries({ queryKey: ["coach-sessions"] });
      if (sessionId) {
        queryClient.invalidateQueries({
          queryKey: ["coach-session", sessionId],
        });
      }
    }
  }, [queryClient, sessionId]);

  const abort = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { send, abort, isStreaming, streamedContent, sessionId };
}
