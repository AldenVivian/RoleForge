/** A single LinkedIn connection extracted from the DOM. */
export interface ExtractedConnection {
  firstName: string;
  lastName: string;
  headline: string | null;
  linkedinProfileUrl: string;
  connectedOn: string | null;
}

/** Batch sent to the RoleForge backend. */
export interface ConnectionBatch {
  connections: BackendConnection[];
  sync_id: string;
  batch_number: number;
  is_final: boolean;
}

/** Single connection formatted for the backend API. */
export interface BackendConnection {
  first_name: string;
  last_name: string;
  headline: string | null;
  linkedin_profile_url: string;
  connected_on: string | null;
}

/** Backend response for an import batch. */
export interface ImportResult {
  new: number;
  updated: number;
  total: number;
  companies_matched: number;
}

/** Sync session progress. */
export interface SyncProgress {
  state: "idle" | "scrolling" | "paused" | "uploading" | "complete" | "error";
  extracted: number;
  uploaded: number;
  newConnections: number;
  companiesMatched: number;
  error?: string;
}

/** Auth state stored in chrome.storage.local. */
export interface AuthState {
  accessToken: string;
  refreshToken: string;
  email: string;
  expiresAt: number; // unix timestamp ms
}

/** Stats from the last sync. */
export interface LastSyncInfo {
  syncedAt: string; // ISO date
  connectionsCount: number;
  newCount: number;
  companiesMatched: number;
}
