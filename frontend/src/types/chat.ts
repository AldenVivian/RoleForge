export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  title: string | null;
  context: string;
  company_id: string | null;
  job_id: string | null;
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

export interface ChatSessionSummary {
  id: string;
  title: string | null;
  context: string;
  updated_at: string;
}

export interface ChatRequest {
  message: string;
  session_id?: string;
  context?: string;
  company_slug?: string;
  job_id?: string;
}

export interface SSEChunk {
  content?: string;
  done?: boolean;
  session_id?: string;
}
