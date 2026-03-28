import type { ConnectionBatch, ImportResult, SyncProgress, AuthState } from "./types";

// ── Content Script → Background ──────────────────────────

export interface SendBatchMessage {
  type: "SEND_BATCH";
  payload: ConnectionBatch;
}

export interface GetAuthMessage {
  type: "GET_AUTH";
}

// ── Background → Content Script ──────────────────────────

export interface BatchResultMessage {
  type: "BATCH_RESULT";
  payload: ImportResult;
}

export interface AuthResultMessage {
  type: "AUTH_RESULT";
  payload: AuthState | null;
}

// ── Popup → Background ──────────────────────────────────

export interface LoginMessage {
  type: "LOGIN";
  payload: { email: string; password: string };
}

export interface LogoutMessage {
  type: "LOGOUT";
}

export interface GetStatusMessage {
  type: "GET_STATUS";
}

// ── Background → Popup ──────────────────────────────────

export interface LoginResultMessage {
  type: "LOGIN_RESULT";
  payload: { success: boolean; error?: string; email?: string };
}

export interface StatusResultMessage {
  type: "STATUS_RESULT";
  payload: {
    auth: AuthState | null;
    lastSync: {
      syncedAt: string;
      connectionsCount: number;
      newCount: number;
      companiesMatched: number;
    } | null;
  };
}

export type ExtensionMessage =
  | SendBatchMessage
  | GetAuthMessage
  | LoginMessage
  | LogoutMessage
  | GetStatusMessage;
