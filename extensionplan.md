# RoleForge Chrome Extension — Plan & Architecture

## Overview

A Chrome extension (Manifest V3) that lets users sync their LinkedIn connections to RoleForge by navigating to their LinkedIn connections page. The extension reads the visible DOM, extracts connection data, and sends it to the RoleForge backend — replacing the manual CSV export workflow.

The user drives the process: they install the extension, log into LinkedIn themselves, navigate to the connections page, and click "Sync." The extension never stores LinkedIn credentials, never makes requests to LinkedIn servers, and never runs in the background without the user's explicit action.

---

## Why This Approach

| Approach | Pros | Cons |
|----------|------|------|
| **CSV Export** (current) | No TOS risk, simple | Bad UX — 7+ clicks, LinkedIn Data Export takes 24-72 hours, users drop off |
| **LinkedIn API** | Official, stable | Requires partnership approval, limited to Marketing API scope, no connection data access |
| **Voyager (unofficial API)** | Comprehensive data | TOS violation, credentials stored server-side, account ban risk, reverse-engineered & fragile |
| **Browser Extension** (this) | Good UX, user-initiated, no stored creds | DOM changes break selectors, Chrome Web Store review, requires install |

The extension is the best balance of UX and compliance. The user is viewing their own data in their own browser — the extension is a personal data export tool.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                Chrome Extension (MV3)                │
│                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │
│  │   Popup UI   │  │   Content    │  │ Background  │ │
│  │  (popup.html │  │   Script     │  │  Service    │ │
│  │   + React)   │  │ (linkedin    │  │  Worker     │ │
│  │              │  │  .com only)  │  │             │ │
│  │ - Auth state │  │              │  │ - Token     │ │
│  │ - Sync btn   │  │ - Detect     │  │   storage   │ │
│  │ - Progress   │  │   /connect.  │  │ - API calls │ │
│  │ - Stats      │  │ - DOM parse  │  │   to backend│ │
│  │              │  │ - Auto-scroll│  │ - Message   │ │
│  │              │  │ - Extract    │  │   relay     │ │
│  │              │  │   contacts   │  │             │ │
│  └──────┬───────┘  └──────┬───────┘  └──────┬─────┘ │
│         │                 │                  │       │
│         └────── chrome.runtime.message ──────┘       │
└──────────────────────────┬──────────────────────────┘
                           │
                    HTTPS (Bearer JWT)
                           │
                           ▼
              ┌────────────────────────┐
              │   RoleForge Backend    │
              │   FastAPI              │
              │                        │
              │  POST /referrals/      │
              │    connections/        │
              │    import/extension    │
              │                        │
              │  - Validates JWT       │
              │  - Normalizes companies│
              │  - Upserts connections │
              │  - Returns stats       │
              └────────────────────────┘
```

---

## File Structure

```
chrome-extension/
├── manifest.json              # MV3 manifest
├── package.json               # Build tooling (Vite + TypeScript)
├── tsconfig.json
├── vite.config.ts             # Builds popup + content + background
├── src/
│   ├── popup/
│   │   ├── index.html         # Popup entry
│   │   ├── popup.tsx          # React root
│   │   ├── App.tsx            # Main popup UI
│   │   ├── components/
│   │   │   ├── LoginForm.tsx  # RoleForge login
│   │   │   ├── SyncPanel.tsx  # Sync status + trigger
│   │   │   └── SyncStats.tsx  # Import results
│   │   └── popup.css          # Tailwind-compiled styles
│   ├── content/
│   │   ├── index.ts           # Content script entry
│   │   ├── detector.ts        # Detect connections page
│   │   ├── scroller.ts        # Auto-scroll with human-like timing
│   │   ├── extractor.ts       # DOM → structured connection data
│   │   └── overlay.ts         # Floating "Sync to RoleForge" UI
│   ├── background/
│   │   └── service-worker.ts  # Auth token management + API relay
│   ├── shared/
│   │   ├── types.ts           # Shared TypeScript interfaces
│   │   ├── messages.ts        # Message type definitions
│   │   └── constants.ts       # URLs, limits, selectors
│   └── assets/
│       ├── icon-16.png
│       ├── icon-48.png
│       └── icon-128.png
├── dist/                      # Build output (gitignored)
└── README.md
```

---

## Manifest V3

```json
{
  "manifest_version": 3,
  "name": "RoleForge — LinkedIn Connection Sync",
  "description": "Sync your LinkedIn connections to RoleForge for referral discovery",
  "version": "1.0.0",
  "permissions": [
    "storage",
    "activeTab"
  ],
  "host_permissions": [
    "https://www.linkedin.com/*"
  ],
  "background": {
    "service_worker": "background/service-worker.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["https://www.linkedin.com/mynetwork/invite-connect/connections/*"],
      "js": ["content/index.js"],
      "css": ["content/overlay.css"],
      "run_at": "document_idle"
    }
  ],
  "action": {
    "default_popup": "popup/index.html",
    "default_icon": {
      "16": "assets/icon-16.png",
      "48": "assets/icon-48.png",
      "128": "assets/icon-128.png"
    }
  },
  "icons": {
    "16": "assets/icon-16.png",
    "48": "assets/icon-48.png",
    "128": "assets/icon-128.png"
  }
}
```

**Key decisions:**
- `activeTab` only — no blanket tab access, only activates when user interacts
- `host_permissions` restricted to `linkedin.com` — Chrome Web Store reviewers check this
- Content script only on the connections page URL — not injected on all LinkedIn pages
- No `cookies` permission — we never read LinkedIn cookies

---

## Data Flow

### First-Time Setup
```
1. User installs extension
2. Opens popup → sees "Sign in to RoleForge"
3. Enters RoleForge credentials (email/password) or clicks "Sign in with LinkedIn"
   → Supabase auth → JWT stored in chrome.storage.local
4. Popup shows "Navigate to your LinkedIn connections page"
   with a direct link: https://www.linkedin.com/mynetwork/invite-connect/connections/
```

### Sync Flow
```
1. User navigates to LinkedIn connections page
2. Content script detects the page → injects floating "Sync to RoleForge" button (bottom-right)
3. User clicks "Sync"
4. Content script:
   a. Reads visible connection cards from DOM
   b. Scrolls down with human-like timing (300-800ms random delay per scroll)
   c. Waits for new cards to load (MutationObserver on connection list container)
   d. Extracts data from each card: name, headline, profile URL, connection date
   e. Deduplicates by profile URL
   f. Sends batches of 50 to background service worker
5. Background service worker:
   a. Retrieves JWT from chrome.storage.local
   b. POSTs batch to backend: POST /api/v1/referrals/connections/import/extension
   c. Relays response (stats) back to content script
6. Content script updates floating overlay with progress
7. When scroll reaches end (no new cards after 3 scroll attempts):
   a. Final batch sent
   b. Overlay shows summary: "Synced 847 connections. 23 match companies hiring now."
```

### Delta Sync (Subsequent Runs)
```
1. Background worker stores last sync timestamp in chrome.storage.local
2. On next sync, content script extracts all visible connections
3. Backend upserts on (user_id, linkedin_profile_url) — existing records update, new ones insert
4. Backend returns: { new: 12, updated: 3, total: 859 }
5. Overlay shows delta: "12 new connections synced"
```

---

## DOM Extraction Strategy

### Target Page
`https://www.linkedin.com/mynetwork/invite-connect/connections/`

### Connection Card Structure (as of 2025)
LinkedIn's DOM is heavily obfuscated with generated class names. Strategy: use `data-*` attributes, ARIA roles, and structural patterns rather than class names.

```
Primary selectors (resilient, in priority order):
1. [data-view-name="connection-card"]           — LinkedIn's own data attribute
2. .mn-connection-card                          — stable BEM-ish class
3. li.mn-connection-card__container              — list item wrapper
4. [class*="connection"] within the main list   — fuzzy fallback

Extraction per card:
- Name:       .mn-connection-card__name  OR  a[data-control-name="connection_profile"] span
- Headline:   .mn-connection-card__occupation  OR  span[class*="occupation"]
- Profile URL: a[href*="/in/"] — the link wrapping the name
- Connected:  time[datetime] OR .time-badge  (if available)
- Avatar:     img[src] within the card (not extracted — not needed)
```

### Resilience Strategy
```typescript
// Try multiple selector strategies in order
const SELECTOR_STRATEGIES = [
  // Strategy 1: Data attributes (most stable)
  {
    card: '[data-view-name="connection-card"]',
    name: '[data-control-name="connection_profile"]',
    headline: '.mn-connection-card__occupation',
    link: 'a[href*="/in/"]',
  },
  // Strategy 2: Semantic classes
  {
    card: '.mn-connection-card',
    name: '.mn-connection-card__name',
    headline: '.mn-connection-card__occupation',
    link: 'a[href*="/in/"]',
  },
  // Strategy 3: Structural fallback (list items with profile links)
  {
    card: 'li:has(a[href*="/in/"])',
    name: 'a[href*="/in/"] span',
    headline: 'span:not(:has(a))',  // non-link span = likely headline
    link: 'a[href*="/in/"]',
  },
];
```

If all strategies fail, the extension shows: "LinkedIn changed their page layout. Please update the extension or use CSV import as a fallback."

---

## Auto-Scroll Behavior

```typescript
const SCROLL_CONFIG = {
  scrollDelay: { min: 400, max: 900 },    // ms between scrolls (human-like)
  scrollDistance: 800,                       // px per scroll
  loadWait: 1500,                           // ms to wait for new cards after scroll
  maxEmptyScrolls: 3,                       // stop after N scrolls with no new cards
  batchSize: 50,                            // send to backend every 50 connections
  maxConnections: 10000,                    // safety cap
};
```

**Anti-detection measures:**
- Random delay between scrolls (not fixed interval)
- Scroll distance varies slightly (+/- 100px)
- Pause after every 200 connections (2-3 second break, like a human reading)
- User can pause/resume at any time via the overlay
- User can cancel — partial data is still saved

---

## Authentication

### Option A: RoleForge Credentials in Popup (primary)
```
1. User enters email + password in popup
2. Popup calls supabase.auth.signInWithPassword()
3. JWT stored in chrome.storage.local (encrypted by Chrome)
4. JWT refreshed automatically by background worker
```

### Option B: Token from RoleForge Web App (seamless)
```
1. User is already logged into RoleForge web app
2. Popup detects this via a lightweight probe:
   fetch(ROLEFORGE_URL + "/api/v1/profile", { credentials: "include" })
3. If authenticated, extract token from response or cookie
4. Store in chrome.storage.local
```

### Option C: OAuth Redirect (future)
```
1. Popup opens RoleForge login page in a new tab
2. After login, RoleForge redirects to a chrome-extension:// URL with token
3. Background worker captures the token
```

**Token refresh:** Background service worker checks token expiry on every API call. If expired, uses Supabase refresh token to get a new JWT. If refresh fails, popup shows "Please sign in again."

---

## Backend Endpoint

### POST /api/v1/referrals/connections/import/extension

```python
class ExtensionConnectionBatch(BaseModel):
    connections: list[ExtensionConnection]
    sync_id: str          # Client-generated UUID for this sync session
    batch_number: int     # 1, 2, 3... for progress tracking
    is_final: bool        # True on last batch

class ExtensionConnection(BaseModel):
    first_name: str
    last_name: str
    headline: str | None = None       # "Senior Engineer at Google"
    linkedin_profile_url: str         # Required — primary dedup key
    connected_on: str | None = None   # If available from DOM

# Response
class ExtensionImportResult(BaseModel):
    new: int              # Newly created connections
    updated: int          # Existing connections updated
    total: int            # Total connections for this user after import
    companies_matched: int  # Connections at companies with active jobs
```

**Processing:**
1. Parse headline → extract `current_company` and `current_title` (split on " at ")
2. Normalize company via `company_normalizer.normalize()`
3. Upsert on `(user_id, linkedin_profile_url)` — update name/headline if changed
4. On `is_final=True`, compute and return `companies_matched`
5. Update `profiles.connections_count`
6. Set `profiles.linkedin_connected = true`

---

## Floating Overlay UI

Injected by the content script on the LinkedIn connections page. Positioned bottom-right, above LinkedIn's messaging widget.

```
┌──────────────────────────────────────┐
│  [RF logo]  RoleForge Connection Sync │
│                                       │
│  Ready to sync your connections.      │
│                                       │
│  [▶ Start Sync]           [╳ Close]  │
└──────────────────────────────────────┘

During sync:
┌──────────────────────────────────────┐
│  [RF logo]  Syncing...               │
│                                       │
│  ████████████░░░░░░░  347 / ~850     │
│  Scrolling through your connections   │
│                                       │
│  [⏸ Pause]              [■ Stop]     │
└──────────────────────────────────────┘

After sync:
┌──────────────────────────────────────┐
│  [RF logo]  Sync Complete            │
│                                       │
│  847 connections synced               │
│  23 match companies hiring now        │
│  12 new since last sync               │
│                                       │
│  [Open RoleForge →]     [╳ Close]    │
└──────────────────────────────────────┘
```

**Styling:** Shadow DOM to prevent LinkedIn CSS from interfering. Minimal, clean design matching RoleForge brand.

---

## Popup UI

```
┌──────────────────────────────────────┐
│  [RF logo]  RoleForge                │
├──────────────────────────────────────┤
│                                       │
│  Not signed in state:                │
│  ┌──────────────────────────────┐    │
│  │  Email: [________________]   │    │
│  │  Pass:  [________________]   │    │
│  │  [Sign In]                   │    │
│  └──────────────────────────────┘    │
│                                       │
│  Signed in state:                    │
│  ┌──────────────────────────────┐    │
│  │  Signed in as test@email.com │    │
│  │  Last sync: 2 hours ago      │    │
│  │  Connections: 847            │    │
│  │                              │    │
│  │  [Go to Connections Page →]  │    │
│  │  [Open RoleForge Dashboard]  │    │
│  │                              │    │
│  │  [Sign Out]                  │    │
│  └──────────────────────────────┘    │
│                                       │
└──────────────────────────────────────┘
```

Width: 360px. Height: auto (max 480px). Built with vanilla HTML/CSS or lightweight Preact for minimal bundle size.

---

## Security & Privacy

| Concern | Mitigation |
|---------|------------|
| LinkedIn credentials | Never accessed or stored. User logs into LinkedIn themselves in their browser. |
| RoleForge JWT | Stored in `chrome.storage.local` (encrypted by Chrome). Never sent to LinkedIn. |
| Connection data in transit | Sent over HTTPS to RoleForge backend only. |
| Data on device | Connections held in memory during extraction, never written to extension storage. |
| Scope of DOM access | Content script only runs on the connections page URL — not on all LinkedIn pages. |
| User consent | Sync only starts when user clicks "Start Sync." No background syncing. |
| Data deletion | User can delete all imported connections from RoleForge at any time. |

---

## Chrome Web Store Considerations

**Listing framing:** "Personal LinkedIn connection exporter and referral path finder" — not "LinkedIn scraper."

**Required for review:**
- Privacy policy explaining what data is collected and how it's used
- Clear user consent before any data extraction
- No background data collection
- Minimal permissions (no `tabs`, no `cookies`, no broad host access)
- Single-purpose: only syncs connections to RoleForge

**Common rejection reasons to avoid:**
- Don't request unnecessary permissions
- Don't inject content scripts on all pages
- Don't send data to third parties (only to RoleForge backend)
- Don't access LinkedIn APIs directly (no XHR to LinkedIn endpoints)
- Include a visible and functional "uninstall" path

---

## Development Phases

### Phase 1: Core Extension (MVP)
- Manifest V3 setup + build tooling (Vite)
- Content script: detect page, extract connections, auto-scroll
- Background service worker: auth token management, API relay
- Popup: sign in, sync status, link to connections page
- Backend: `/import/extension` endpoint
- Floating overlay: start/stop/progress/complete states

### Phase 2: Polish
- Delta sync (only new connections since last sync)
- Selector resilience (multiple strategies + graceful degradation)
- Error recovery (resume after network failure)
- Popup shows last sync stats and connection count
- "Sync outdated" indicator when >7 days since last sync

### Phase 3: Enhanced Extraction
- Extract company from headline parsing ("Senior Engineer at Google" → company: Google)
- Extract mutual connections count if visible
- Extract profile picture URL for richer UI in RoleForge
- Extract education/alma mater from hover cards (requires profile page visit — future)

---

## Build & Development

```bash
# Install dependencies
cd chrome-extension && npm install

# Development (watch mode)
npm run dev

# Build for production
npm run build

# Load in Chrome
# 1. chrome://extensions/
# 2. Enable Developer Mode
# 3. Load Unpacked → select chrome-extension/dist/
```

**Tech stack:**
- TypeScript throughout
- Vite with `@crxjs/vite-plugin` for MV3 HMR during development
- Preact for popup UI (3KB vs React's 40KB — matters for extension bundle size)
- Tailwind CSS (popup only, compiled to static CSS)
- No external dependencies in content script (zero bloat in LinkedIn's page)
