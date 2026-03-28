/**
 * RoleForge Content Script — LinkedIn Connections Page
 *
 * Injected only on linkedin.com/mynetwork/invite-connect/connections/.
 * Detects connection cards, provides a floating overlay for the user
 * to trigger a sync, auto-scrolls to load all connections, extracts
 * data from the DOM, and sends batches to the background service worker.
 */

import { SCROLL_CONFIG } from "../shared/constants";
import type {
  ExtractedConnection,
  BackendConnection,
  SyncProgress,
  ImportResult,
} from "../shared/types";
import type { SendBatchMessage } from "../shared/messages";
import { detectStrategy, extractConnections, countCards } from "./extractor";
import { startAutoScroll, ScrollController } from "./scroller";
import { createOverlay } from "./overlay";

// ── State ────────────────────────────────────────────────

let syncInProgress = false;
let scrollController: ScrollController | null = null;
const seen = new Set<string>();
let allExtracted: ExtractedConnection[] = [];
let batchNumber = 0;
let totalNew = 0;
let totalCompaniesMatched = 0;
let syncId = "";

const progress: SyncProgress = {
  state: "idle",
  extracted: 0,
  uploaded: 0,
  newConnections: 0,
  companiesMatched: 0,
};

// ── Helpers ──────────────────────────────────────────────

function generateSyncId(): string {
  return "sync-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function toBackendFormat(conn: ExtractedConnection): BackendConnection {
  return {
    first_name: conn.firstName,
    last_name: conn.lastName,
    headline: conn.headline,
    linkedin_profile_url: conn.linkedinProfileUrl,
    connected_on: conn.connectedOn,
  };
}

async function sendBatch(
  connections: BackendConnection[],
  isFinal: boolean
): Promise<ImportResult | null> {
  batchNumber++;
  const message: SendBatchMessage = {
    type: "SEND_BATCH",
    payload: {
      connections,
      sync_id: syncId,
      batch_number: batchNumber,
      is_final: isFinal,
    },
  };

  try {
    const response = await chrome.runtime.sendMessage(message);
    if (response?.error) {
      console.error("[RoleForge] Batch send error:", response.error);
      return null;
    }
    return response?.payload as ImportResult;
  } catch (err) {
    console.error("[RoleForge] Failed to send batch:", err);
    return null;
  }
}

async function flushBatch(isFinal: boolean) {
  // Grab pending connections that haven't been uploaded yet
  const pending = allExtracted.slice(progress.uploaded).map(toBackendFormat);
  if (pending.length === 0 && !isFinal) return;

  progress.state = "uploading";
  overlay?.update({ ...progress });

  const result = await sendBatch(pending, isFinal);
  if (result) {
    progress.uploaded += pending.length;
    totalNew += result.new;
    totalCompaniesMatched = result.companies_matched;
    progress.newConnections = totalNew;
    progress.companiesMatched = totalCompaniesMatched;
  }

  progress.state = syncInProgress ? "scrolling" : progress.state;
  overlay?.update({ ...progress });
}

// ── Overlay Setup ────────────────────────────────────────

let overlay: ReturnType<typeof createOverlay> | null = null;

function initOverlay() {
  overlay = createOverlay({
    onStart: startSync,
    onPause: () => {
      scrollController?.pause();
      progress.state = "paused";
      overlay?.update({ ...progress });
    },
    onResume: () => {
      scrollController?.resume();
      progress.state = "scrolling";
      overlay?.update({ ...progress });
    },
    onStop: () => {
      scrollController?.abort();
      syncInProgress = false;
      // Send final batch with whatever we have
      finishSync();
    },
    onClose: () => {
      overlay?.remove();
      overlay = null;
    },
    onOpenApp: () => {
      window.open("http://localhost:3000/referrals/connections", "_blank");
    },
  });

  overlay.update({ ...progress });
}

// ── Sync Flow ────────────────────────────────────────────

async function startSync() {
  // Check auth first
  try {
    const authResponse = await chrome.runtime.sendMessage({ type: "GET_AUTH" });
    if (!authResponse?.payload) {
      progress.state = "error";
      progress.error = "Not signed in. Open the RoleForge extension popup to sign in.";
      overlay?.update({ ...progress });
      return;
    }
  } catch {
    progress.state = "error";
    progress.error = "Extension error. Try reloading the page.";
    overlay?.update({ ...progress });
    return;
  }

  // Detect DOM strategy (retry a few times — cards may still be rendering)
  let strategy = detectStrategy();
  if (!strategy) {
    for (let attempt = 0; attempt < 3; attempt++) {
      await new Promise((r) => setTimeout(r, 1500));
      // Scroll down slightly to trigger lazy-loading of cards
      window.scrollBy({ top: 300, behavior: "smooth" });
      await new Promise((r) => setTimeout(r, 1000));
      strategy = detectStrategy();
      if (strategy) break;
    }
  }
  if (!strategy) {
    progress.state = "error";
    progress.error =
      "Could not detect LinkedIn connection cards. LinkedIn may have updated their layout. Try CSV import as a fallback.";
    overlay?.update({ ...progress });
    return;
  }

  // Reset state
  syncInProgress = true;
  seen.clear();
  allExtracted = [];
  batchNumber = 0;
  totalNew = 0;
  totalCompaniesMatched = 0;
  syncId = generateSyncId();

  progress.state = "scrolling";
  progress.extracted = 0;
  progress.uploaded = 0;
  progress.newConnections = 0;
  progress.companiesMatched = 0;
  progress.error = undefined;
  overlay?.update({ ...progress });

  // Extract connections already visible before scrolling
  const initial = extractConnections(strategy, seen);
  allExtracted.push(...initial);
  progress.extracted = allExtracted.length;
  overlay?.update({ ...progress });

  // Start auto-scroll
  scrollController = startAutoScroll(
    () => countCards(strategy),
    {
      onScroll: () => {
        // Extract any new connections that appeared
        const newConns = extractConnections(strategy, seen);
        if (newConns.length > 0) {
          allExtracted.push(...newConns);
          progress.extracted = allExtracted.length;
          overlay?.update({ ...progress });
        }

        // Flush batch when we have enough pending
        const pending = allExtracted.length - progress.uploaded;
        if (pending >= SCROLL_CONFIG.batchSize) {
          flushBatch(false);
        }
      },
      onEnd: () => {
        syncInProgress = false;
        finishSync();
      },
      onPause: () => {
        // Periodic human-like pause — overlay already updates via scroll callback
      },
    }
  );
}

async function finishSync() {
  // Final extraction pass
  const strategy = detectStrategy();
  if (strategy) {
    const finalConns = extractConnections(strategy, seen);
    if (finalConns.length > 0) {
      allExtracted.push(...finalConns);
      progress.extracted = allExtracted.length;
    }
  }

  // Send any remaining connections as the final batch
  await flushBatch(true);

  progress.state = "complete";
  progress.uploaded = allExtracted.length;
  overlay?.update({ ...progress });

  // Store last sync info
  try {
    await chrome.runtime.sendMessage({
      type: "SAVE_LAST_SYNC",
      payload: {
        syncedAt: new Date().toISOString(),
        connectionsCount: allExtracted.length,
        newCount: totalNew,
        companiesMatched: totalCompaniesMatched,
      },
    });
  } catch {
    // Non-critical
  }
}

// ── Init ─────────────────────────────────────────────────

function init() {
  // Small delay to let LinkedIn finish rendering
  setTimeout(() => {
    initOverlay();
    console.log("[RoleForge] Connection sync overlay ready.");
  }, 1500);
}

// Run
init();
