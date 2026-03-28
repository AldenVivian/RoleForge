/**
 * RoleForge Background Service Worker
 *
 * Handles:
 * - Auth token storage and refresh
 * - API calls to the RoleForge backend (relay from content script)
 * - Last sync info persistence
 */

import { API_BASE, STORAGE_KEYS } from "../shared/constants";
import type { AuthState, LastSyncInfo, ConnectionBatch, ImportResult } from "../shared/types";

// ── Storage Helpers ──────────────────────────────────────

async function getAuth(): Promise<AuthState | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.AUTH);
  return result[STORAGE_KEYS.AUTH] || null;
}

async function setAuth(auth: AuthState | null): Promise<void> {
  if (auth) {
    await chrome.storage.local.set({ [STORAGE_KEYS.AUTH]: auth });
  } else {
    await chrome.storage.local.remove(STORAGE_KEYS.AUTH);
  }
}

async function getLastSync(): Promise<LastSyncInfo | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.LAST_SYNC);
  return result[STORAGE_KEYS.LAST_SYNC] || null;
}

async function setLastSync(info: LastSyncInfo): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.LAST_SYNC]: info });
}

// ── Auth ─────────────────────────────────────────────────

async function login(
  email: string,
  password: string
): Promise<{ success: boolean; error?: string; email?: string }> {
  try {
    // Call Supabase auth directly (GoTrue endpoint)
    const supabaseUrl = "http://localhost:54321"; // local supabase
    // In production, use the actual Supabase URL
    // For now, authenticate via the RoleForge backend
    const res = await fetch(`${API_BASE}/auth/extension-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Login failed" }));
      return { success: false, error: err.detail || "Login failed" };
    }

    const data = await res.json();
    const auth: AuthState = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      email: data.email || email,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    };

    await setAuth(auth);
    return { success: true, email: auth.email };
  } catch (err) {
    return { success: false, error: "Network error. Is RoleForge running?" };
  }
}

async function logout(): Promise<void> {
  await setAuth(null);
}

/** Get a valid access token, refreshing if expired. */
async function getValidToken(): Promise<string | null> {
  const auth = await getAuth();
  if (!auth) return null;

  // Check if token is still valid (with 60s buffer)
  if (auth.expiresAt > Date.now() + 60_000) {
    return auth.accessToken;
  }

  // Try to refresh
  try {
    const res = await fetch(`${API_BASE}/auth/extension-refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: auth.refreshToken }),
    });

    if (!res.ok) {
      await setAuth(null);
      return null;
    }

    const data = await res.json();
    const newAuth: AuthState = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || auth.refreshToken,
      email: auth.email,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    };

    await setAuth(newAuth);
    return newAuth.accessToken;
  } catch {
    return auth.accessToken; // Try with existing token
  }
}

// ── API Calls ────────────────────────────────────────────

async function sendConnectionBatch(
  batch: ConnectionBatch
): Promise<ImportResult | { error: string }> {
  const token = await getValidToken();
  if (!token) {
    return { error: "Not authenticated. Please sign in." };
  }

  try {
    const res = await fetch(`${API_BASE}/referrals/connections/import/extension`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(batch),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Import failed" }));
      return { error: err.detail || `Import failed (${res.status})` };
    }

    return await res.json();
  } catch (err) {
    return { error: "Network error. Is RoleForge backend running?" };
  }
}

// ── Message Handler ──────────────────────────────────────

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handler = async () => {
    switch (message.type) {
      case "GET_AUTH": {
        const auth = await getAuth();
        return { payload: auth };
      }

      case "LOGIN": {
        const { email, password } = message.payload;
        const result = await login(email, password);
        return { payload: result };
      }

      case "LOGOUT": {
        await logout();
        return { payload: { success: true } };
      }

      case "GET_STATUS": {
        const auth = await getAuth();
        const lastSync = await getLastSync();
        return { payload: { auth, lastSync } };
      }

      case "SEND_BATCH": {
        const result = await sendConnectionBatch(message.payload);
        if ("error" in result) {
          return { error: result.error };
        }
        return { payload: result };
      }

      case "SAVE_LAST_SYNC": {
        await setLastSync(message.payload);
        return { payload: { success: true } };
      }

      default:
        return { error: `Unknown message type: ${message.type}` };
    }
  };

  // Required for async sendResponse in MV3
  handler().then(sendResponse);
  return true; // Keep message channel open for async response
});

console.log("[RoleForge] Background service worker loaded.");
