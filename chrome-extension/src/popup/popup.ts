/**
 * RoleForge Extension Popup
 *
 * Vanilla TypeScript — no framework dependencies to keep the bundle tiny.
 * Handles: sign in, status display, link to LinkedIn connections page.
 */

import { LINKEDIN_CONNECTIONS_URL } from "../shared/constants";

const app = document.getElementById("app")!;

// ── State ────────────────────────────────────────────────

interface PopupState {
  loading: boolean;
  auth: { email: string } | null;
  lastSync: {
    syncedAt: string;
    connectionsCount: number;
    newCount: number;
    companiesMatched: number;
  } | null;
  error: string | null;
}

const state: PopupState = {
  loading: true,
  auth: null,
  lastSync: null,
  error: null,
};

// ── Render ───────────────────────────────────────────────

function render() {
  if (state.loading) {
    app.innerHTML = `
      <div class="popup">
        <div class="header">
          <div class="logo">RF</div>
          <div class="header-text">
            <h1>RoleForge</h1>
            <p>LinkedIn Connection Sync</p>
          </div>
        </div>
        <p style="text-align:center;color:#9ca3af;">Loading...</p>
      </div>
    `;
    return;
  }

  if (!state.auth) {
    renderLogin();
  } else {
    renderDashboard();
  }
}

function renderLogin() {
  app.innerHTML = `
    <div class="popup">
      <div class="header">
        <div class="logo">RF</div>
        <div class="header-text">
          <h1>RoleForge</h1>
          <p>Sign in to sync connections</p>
        </div>
      </div>

      ${state.error ? `<div class="error">${state.error}</div>` : ""}

      <form id="login-form">
        <div class="form-group">
          <label for="email">Email</label>
          <input type="email" id="email" placeholder="you@example.com" required>
        </div>
        <div class="form-group">
          <label for="password">Password</label>
          <input type="password" id="password" placeholder="Your password" required>
        </div>
        <button type="submit" class="btn btn-primary" id="login-btn">Sign In</button>
      </form>

      <a href="http://localhost:3000/signup" target="_blank" class="btn btn-link">
        Don't have an account? Sign up
      </a>
    </div>
  `;

  document.getElementById("login-form")!.addEventListener("submit", handleLogin);
}

function renderDashboard() {
  const syncInfo = state.lastSync;
  const syncAge = syncInfo
    ? formatTimeAgo(new Date(syncInfo.syncedAt))
    : null;

  app.innerHTML = `
    <div class="popup">
      <div class="header">
        <div class="logo">RF</div>
        <div class="header-text">
          <h1>RoleForge</h1>
          <p>LinkedIn Connection Sync</p>
        </div>
      </div>

      <div class="user-email">Signed in as ${state.auth!.email}</div>

      <div class="status-panel">
        ${
          syncInfo
            ? `
          <div class="status-row">
            <span>Last sync</span>
            <span class="status-value">${syncAge}</span>
          </div>
          <div class="status-row">
            <span>Connections</span>
            <span class="status-value">${syncInfo.connectionsCount}</span>
          </div>
          <div class="status-row">
            <span>Companies hiring</span>
            <span class="status-value">${syncInfo.companiesMatched}</span>
          </div>
        `
            : `
          <div class="status-row">
            <span>No connections synced yet</span>
          </div>
        `
        }
      </div>

      <a href="${LINKEDIN_CONNECTIONS_URL}" target="_blank" class="btn btn-primary">
        ${syncInfo ? "Sync Again" : "Go to Connections Page"}
      </a>

      <a href="http://localhost:3000/referrals/connections" target="_blank" class="btn btn-secondary">
        Open RoleForge Dashboard
      </a>

      <hr class="divider">

      <button class="btn btn-link" id="logout-btn">Sign Out</button>
    </div>
  `;

  document.getElementById("logout-btn")!.addEventListener("click", handleLogout);
}

// ── Handlers ─────────────────────────────────────────────

async function handleLogin(e: Event) {
  e.preventDefault();
  state.error = null;

  const email = (document.getElementById("email") as HTMLInputElement).value;
  const password = (document.getElementById("password") as HTMLInputElement).value;
  const btn = document.getElementById("login-btn") as HTMLButtonElement;

  btn.disabled = true;
  btn.textContent = "Signing in...";

  const response = await chrome.runtime.sendMessage({
    type: "LOGIN",
    payload: { email, password },
  });

  if (response?.payload?.success) {
    state.auth = { email: response.payload.email || email };
    state.error = null;
    render();
  } else {
    state.error = response?.payload?.error || "Login failed";
    render();
  }
}

async function handleLogout() {
  await chrome.runtime.sendMessage({ type: "LOGOUT" });
  state.auth = null;
  state.lastSync = null;
  render();
}

// ── Helpers ──────────────────────────────────────────────

function formatTimeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

// ── Init ─────────────────────────────────────────────────

async function init() {
  const response = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
  const payload = response?.payload;

  if (payload?.auth) {
    state.auth = { email: payload.auth.email };
  }
  if (payload?.lastSync) {
    state.lastSync = payload.lastSync;
  }

  state.loading = false;
  render();
}

init();
