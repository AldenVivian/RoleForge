/** RoleForge backend URL. */
export const BACKEND_URL =
  "http://localhost:8000";

export const API_BASE = `${BACKEND_URL}/api/v1`;

/** LinkedIn connections page URL. */
export const LINKEDIN_CONNECTIONS_URL =
  "https://www.linkedin.com/mynetwork/invite-connect/connections/";

/** Scroll behavior configuration. */
export const SCROLL_CONFIG = {
  /** Minimum delay between scrolls (ms). */
  scrollDelayMin: 400,
  /** Maximum delay between scrolls (ms). */
  scrollDelayMax: 900,
  /** Pixels to scroll per step. */
  scrollDistance: 1200,
  /** Variance in scroll distance (px). */
  scrollVariance: 200,
  /** Time to wait for new cards to load after scroll (ms). */
  loadWait: 2500,
  /** Stop after N consecutive scrolls with no new cards. */
  maxEmptyScrolls: 8,
  /** Send extracted connections to backend in batches of this size. */
  batchSize: 50,
  /** Safety cap on total connections extracted. */
  maxConnections: 10000,
  /** Pause for this long after every N connections (ms). */
  pauseAfterCount: 200,
  /** Duration of the periodic pause (ms). */
  pauseDuration: 2500,
};

/** Chrome storage keys. */
export const STORAGE_KEYS = {
  AUTH: "roleforge_auth",
  LAST_SYNC: "roleforge_last_sync",
} as const;
