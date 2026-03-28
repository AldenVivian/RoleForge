import type { SyncProgress } from "../shared/types";

const OVERLAY_ID = "roleforge-sync-overlay";

/** Inject the floating overlay into the page using Shadow DOM. */
export function createOverlay(callbacks: {
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onClose: () => void;
  onOpenApp: () => void;
}): { update: (progress: SyncProgress) => void; remove: () => void } {
  // Remove existing overlay if any
  document.getElementById(OVERLAY_ID)?.remove();

  // Create host element with Shadow DOM to isolate styles
  const host = document.createElement("div");
  host.id = OVERLAY_ID;
  host.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    z-index: 999999;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  `;

  const shadow = host.attachShadow({ mode: "closed" });

  // Styles
  const style = document.createElement("style");
  style.textContent = `
    .rf-overlay {
      background: #fff;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      box-shadow: 0 8px 30px rgba(0,0,0,0.12);
      padding: 16px 20px;
      width: 320px;
      color: #1f2937;
      font-size: 13px;
      line-height: 1.5;
    }
    .rf-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }
    .rf-title {
      font-weight: 600;
      font-size: 14px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .rf-logo {
      width: 20px;
      height: 20px;
      background: #2563eb;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-weight: 700;
      font-size: 11px;
    }
    .rf-close {
      background: none;
      border: none;
      cursor: pointer;
      color: #9ca3af;
      font-size: 18px;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .rf-close:hover { background: #f3f4f6; color: #374151; }
    .rf-body { margin-bottom: 12px; color: #6b7280; }
    .rf-progress-bar {
      width: 100%;
      height: 6px;
      background: #e5e7eb;
      border-radius: 3px;
      overflow: hidden;
      margin: 8px 0;
    }
    .rf-progress-fill {
      height: 100%;
      background: #2563eb;
      border-radius: 3px;
      transition: width 0.3s ease;
    }
    .rf-stats { font-size: 12px; color: #9ca3af; }
    .rf-actions {
      display: flex;
      gap: 8px;
    }
    .rf-btn {
      flex: 1;
      padding: 8px 12px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      border: none;
      transition: background 0.15s;
    }
    .rf-btn-primary {
      background: #2563eb;
      color: #fff;
    }
    .rf-btn-primary:hover { background: #1d4ed8; }
    .rf-btn-secondary {
      background: #f3f4f6;
      color: #374151;
    }
    .rf-btn-secondary:hover { background: #e5e7eb; }
    .rf-btn-danger {
      background: #fef2f2;
      color: #dc2626;
    }
    .rf-btn-danger:hover { background: #fee2e2; }
    .rf-success { color: #059669; font-weight: 500; }
    .rf-error { color: #dc2626; }
  `;
  shadow.appendChild(style);

  // Container
  const container = document.createElement("div");
  container.className = "rf-overlay";
  shadow.appendChild(container);

  function render(progress: SyncProgress) {
    const { state, extracted, uploaded, newConnections, companiesMatched, error } = progress;

    let html = `
      <div class="rf-header">
        <span class="rf-title">
          <span class="rf-logo">RF</span>
          ${
            state === "complete"
              ? "Sync Complete"
              : state === "error"
                ? "Sync Error"
                : state === "idle"
                  ? "RoleForge Connection Sync"
                  : "Syncing..."
          }
        </span>
        <button class="rf-close" data-action="close">&times;</button>
      </div>
    `;

    if (state === "idle") {
      html += `
        <div class="rf-body">
          Ready to sync your LinkedIn connections to RoleForge for referral discovery.
        </div>
        <div class="rf-actions">
          <button class="rf-btn rf-btn-primary" data-action="start">Start Sync</button>
        </div>
      `;
    } else if (state === "scrolling" || state === "uploading") {
      const estimate = extracted > 0 ? ` / ~${Math.ceil(extracted / 50) * 50 + 100}` : "";
      const pct = Math.min(95, (extracted / Math.max(extracted + 100, 200)) * 100);
      html += `
        <div class="rf-progress-bar">
          <div class="rf-progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="rf-body">
          ${extracted} connections found${estimate}<br>
          <span class="rf-stats">${uploaded} uploaded to RoleForge</span>
        </div>
        <div class="rf-actions">
          <button class="rf-btn rf-btn-secondary" data-action="pause">Pause</button>
          <button class="rf-btn rf-btn-danger" data-action="stop">Stop</button>
        </div>
      `;
    } else if (state === "paused") {
      html += `
        <div class="rf-body">
          Sync paused. ${extracted} connections found so far.
        </div>
        <div class="rf-actions">
          <button class="rf-btn rf-btn-primary" data-action="resume">Resume</button>
          <button class="rf-btn rf-btn-danger" data-action="stop">Stop</button>
        </div>
      `;
    } else if (state === "complete") {
      html += `
        <div class="rf-body">
          <span class="rf-success">${uploaded} connections synced</span><br>
          ${newConnections > 0 ? `${newConnections} new since last sync<br>` : ""}
          ${companiesMatched > 0 ? `${companiesMatched} match companies hiring now` : ""}
        </div>
        <div class="rf-actions">
          <button class="rf-btn rf-btn-primary" data-action="open-app">Open RoleForge</button>
          <button class="rf-btn rf-btn-secondary" data-action="close">Close</button>
        </div>
      `;
    } else if (state === "error") {
      html += `
        <div class="rf-body">
          <span class="rf-error">${error || "An error occurred during sync."}</span>
        </div>
        <div class="rf-actions">
          <button class="rf-btn rf-btn-primary" data-action="start">Retry</button>
          <button class="rf-btn rf-btn-secondary" data-action="close">Close</button>
        </div>
      `;
    }

    container.innerHTML = html;

    // Bind action buttons
    container.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = (btn as HTMLElement).dataset.action;
        switch (action) {
          case "start":
            callbacks.onStart();
            break;
          case "pause":
            callbacks.onPause();
            break;
          case "resume":
            callbacks.onResume();
            break;
          case "stop":
            callbacks.onStop();
            break;
          case "close":
            callbacks.onClose();
            break;
          case "open-app":
            callbacks.onOpenApp();
            break;
        }
      });
    });
  }

  document.body.appendChild(host);

  return {
    update: render,
    remove: () => host.remove(),
  };
}
