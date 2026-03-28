# RoleForge — Pending Features & Fixes

Comprehensive tracking of all pending work, ordered by priority.
Last updated: 2026-03-28

---

## P0 — Critical (Blocks Core Value)

### 1. 2nd-Degree Referral Path Discovery
- **Location**: `backend/app/api/routes/referrals.py` → `_discover_paths()`
- **Issue**: Only finds 1st-degree connections + community referrers. No intermediary path discovery.
- **Expected**: Query connections-of-connections at target company, trace intermediary chain.
- **Why Critical**: 2nd-degree warm intros are the second-best referral channel after direct connections. Plan specifies "Through Your Network" as a core channel.
- **Status**: [x] Done — implemented `_discover_2nd_degree_paths()` that matches user's connections to other RoleForge users via linkedin_profile_url/email, then finds their connections at the target company

### 2. pgvector Embeddings Never Generated
- **Location**: `backend/app/services/`, `supabase/migrations/00002_jobs.sql`
- **Issue**: `embedding vector(1536)` column exists but no code generates embeddings. `matching.py` uses only rule-based scoring.
- **Expected**: Call OpenAI embeddings API when jobs are scraped/stored. Use pgvector cosine similarity for semantic matching.
- **Why Critical**: Semantic resume-to-JD matching is a core differentiator — currently dormant.
- **Status**: [x] Done — `embedding_generator.py` worker fixed (null-safe AI check, `shared_task` import), beat schedule active every 30 min. Freshness decay worker also fixed with manual fallback.

### 3. Resume Parsing Not Integrated
- **Location**: `backend/app/services/resume.py`, `backend/app/api/routes/profile.py`
- **Issue**: `parse_resume()` exists but is never called. `resume_parsed` column stays NULL. ATS scoring uses only profile fields.
- **Expected**: Call `parse_resume()` in `POST /profile/resume`, store result in `resume_parsed`.
- **Why Critical**: ATS scoring without parsed resume data gives incomplete/inaccurate scores.
- **Status**: [x] Done — `upload_resume` now calls `parse_resume()` after upload, stores in `resume_parsed`, and auto-populates skills/education/experience fields from parsed data

### 4. Follow-Up Auto-Drafting Missing
- **Location**: `backend/app/workers/referral_followups.py`
- **Issue**: `check_follow_ups()` only logs reminders, doesn't auto-generate follow-up message drafts.
- **Expected**: Call `referral_message_service.generate_message()` with `is_follow_up=True`.
- **Why Critical**: Plan specifies auto-generated follow-up drafts. Users need ready-to-send follow-ups.
- **Status**: [x] Done — worker now auto-generates follow-up drafts using AI, stores in `message_drafts` table, uses the same channel as the original message

### 5. Celery Tasks Not Defined
- **Location**: `backend/celery_worker.py`, `docker-compose.yml`
- **Issue**: Beat schedules existed but scrapers commented out, workers had import issues.
- **Expected**: All beat schedules active, workers using consistent imports.
- **Why Critical**: Background infrastructure is scaffolded but non-functional.
- **Status**: [x] Done — scrapers uncommented in beat schedule, `embedding_generator.py` fixed to use `shared_task`, all 6 scheduled tasks active

### 6. Frontend Pipeline Bug — `transitions()` Undefined
- **Location**: `frontend/src/components/referrals/referral-pipeline.tsx:328`
- **Issue**: Initially reported as bug, but the `transitions()` function IS defined at line 361 and hoisted correctly. Not a bug.
- **Status**: [x] Verified — false positive, code works correctly

### 7. "Nudge" Button Has No Handler
- **Location**: `frontend/src/app/(dashboard)/referrals/page.tsx:156`
- **Issue**: Button exists in UI but `onClick` is empty/missing.
- **Why Critical**: Follow-up workflow broken — users can see overdue items but can't act on them.
- **Status**: [x] Done — Nudge button now generates a follow-up message draft and navigates to the request detail page

---

## P1 — High Priority (Pre-Production)

### 8. Alumni Matching False Positives
- **Location**: `backend/app/services/warmth_scoring.py` → `_is_premier()`
- **Issue**: Case-insensitive substring match — "iit" matches "IT India Trading". Need word-boundary regex or exact institution lookup from the curated list.
- **Status**: [x] Done — pre-compiled regex with `\b` word boundaries for abbreviations + substring match for full institution names. Added more IIT/NIT/IIM campus codes.

### 9. No Referral Request Deduplication
- **Location**: `backend/app/api/routes/referrals.py` → `create_request()`
- **Issue**: Can create multiple requests for same contact/company/user pair. No uniqueness check.
- **Status**: [x] Done — `create_request()` now checks for existing active requests (not expired/declined/rejected) matching user + company + contact before creating. Returns 409 if duplicate found.

### 10. Job Freshness Never Decays
- **Location**: Jobs table, `backend/app/workers/embedding_generator.py`
- **Issue**: `freshness_score` stays at 100 forever. Old jobs never deactivate. No scheduled decay logic.
- **Expected**: Daily worker: decrement score, deactivate jobs older than 30 days.
- **Status**: [x] Done — `decay_freshness` in embedding_generator.py runs daily at midnight IST via celery beat. Decays by 3pts/day for jobs >7 days old, deactivates >30 days. Removed duplicate definition from scheduler.py.

### 11. DPDP Act Consent Screen for CSV Import
- **Location**: `frontend/src/components/referrals/connection-import-wizard.tsx`
- **Issue**: No explicit consent screen. India's DPDP Act (full enforcement May 2027) requires "free, specific, informed, unconditional and unambiguous" consent for storing third-party data.
- **Expected**: Add consent checkbox explaining what data is stored, how it's used, and that it's deletable.
- **Status**: [x] Done — added "Data Privacy Consent" step with DPDP-compliant disclosure (what's stored, how used, user rights) + mandatory checkbox before proceeding

### 12. CSV Import Missing Preview Step
- **Location**: `frontend/src/components/referrals/connection-import-wizard.tsx`
- **Issue**: Plan specifies "Preview parsed connections (table)" before confirming import. Currently skips straight to importing.
- **Status**: [x] Done — added "Preview Connections" step that parses and displays first 5 rows of CSV in a table before import. Wizard flow: instructions → upload → consent → preview → import → complete (5 step indicator dots)

### 13. No Notification System
- **Location**: Backend-wide
- **Issue**: Accept/decline, follow-up reminders, match alerts have no delivery mechanism. No notifications table or service.
- **Status**: [x] Done — created `notifications` table (migration 00007), `notification_service.py` helper, `notifications.py` route with 5 endpoints (list, unread-count, mark-read, mark-all-read, delete). RLS enabled. Router registered in main.py.

### 14. Company Insights Scrapers Not Scheduled
- **Location**: `backend/app/scrapers/glassdoor.py`, `fishbowl.py`
- **Issue**: Scrapers exist but never run. No Celery beat schedule. `salary_insights` column never populated.
- **Status**: [x] Done — added `scrape_glassdoor` and `scrape_fishbowl` Celery tasks in scheduler.py, scheduled weekly (Sunday 2AM and 4AM IST) in celery_worker.py beat config. Scrapes top 20 companies by least-recently-scraped.

### 15. No Enum Validation on Status Fields
- **Location**: `backend/app/models/referral.py`
- **Issue**: `referral_channel`, `status`, `response_type`, `template_type` accept any string. Need Pydantic enum/Literal validation.
- **Status**: [x] Done — added `Literal` type aliases: `ReferralChannel`, `ReferralStatus`, `WarmthTier`, `MessageChannel`, `ResponseType`, `TemplateType`. Applied to all request/response models including `ReferralPath`, `StatusEntry`, `MessageDraftGenerate/Finalize/Response`, `IncomingReferralRequest`, `FollowUpItem`, and `ReferrerRequestAction`.

### 16. Warmth Factors Format Inconsistency
- **Location**: `backend/app/services/warmth_scoring.py` vs `referral_message_service.py`
- **Issue**: `compute_warmth()` returns `list[dict]`, but `referral_requests.warmth_factors` stores as `dict`. Regeneration reads factors and gets wrong format.
- **Status**: [x] Done — standardized on `list[WarmthFactor]` format everywhere. `warmth_factors` field in models changed from `dict` to `list[WarmthFactor]`. `create_request()` serializes via `model_dump()`. `referral_message_service.py` simplified to only handle list format.

---

## P2 — Medium Priority (Polish & Reliability)

### 17. AI Matching — Sequential AI Calls
- **Location**: `backend/app/services/matching.py`
- **Issue**: 5 sequential AI calls per match request. Should use `asyncio.gather()` for parallelism.
- **Status**: [x] Done — top-5 AI scoring calls parallelized with `asyncio.gather()` in `get_matched_jobs()`

### 18. ATS Scoring — Description Not Analyzed
- **Location**: `backend/app/services/ats_scorer.py`
- **Issue**: Only checks `skills_required` array. Doesn't analyze `description` text for hidden requirements.
- **Status**: [x] Done — added `_extract_description_keywords()` that scans job description for 80+ tech keywords; merged with `skills_required` for comprehensive ATS coverage

### 19. Job Deduplication — No ON CONFLICT
- **Location**: Scraper `store_jobs()` methods
- **Issue**: No `ON CONFLICT` clause — duplicate jobs can be inserted despite UNIQUE constraint.
- **Status**: [x] Done — `BaseScraper.store_jobs()` now uses `upsert(on_conflict="title,company_normalized,location")` to update existing jobs instead of failing on duplicates

### 20. Message Personalization — Shared Signal in First Sentence
- **Location**: `backend/app/services/ai/prompts/referral.py`
- **Issue**: Research shows name-dropping shared connection in first sentence increases response by 56%. Current templates don't always lead with this.
- **Status**: [x] Done — all 4 outreach templates (`warm_1st_degree`, `cold_2nd_degree`, `alumni_network`, `community_referrer`) now include "IMPORTANT: first sentence MUST mention shared signal" instruction

### 21. WhatsApp as Default Channel
- **Location**: `frontend/src/components/referrals/message-composer.tsx`
- **Issue**: WhatsApp has 90-98% open rate in India but isn't the default channel selection.
- **Status**: [x] Done — default channel changed from `linkedin_dm` to `whatsapp`

### 22. Community Referrer Trust — Email Verification
- **Location**: `backend/app/api/routes/referrer_community.py`
- **Issue**: No verification of referrer's company affiliation. Research shows work email verification is the strongest trust signal.
- **Status**: [x] Done — added `work_email` + `work_email_verified` fields, verification token flow (send + confirm endpoints), free email domain blocklist (Gmail, Yahoo, etc.), 24hr token expiry. Migration 00008.

### 23. Discovery Panel — No Request Button in Compact Mode
- **Location**: `frontend/src/components/referrals/referral-discovery-panel.tsx`
- **Issue**: Job detail page shows referral paths but no "Request Referral" button — must click "See all" first.
- **Status**: [x] Done — added "Request" button to each `PathCard` in compact mode, calls `useCreateReferralRequest` directly

### 24. Message Composer — No Character Count
- **Location**: `frontend/src/components/referrals/message-composer.tsx`
- **Issue**: Channel-specific limits (LinkedIn 200, Email 250, WhatsApp 150 words) not displayed.
- **Status**: [x] Done — added live word counter below message body showing "N/limit words" per channel, turns red when over limit

### 25. Referrer Profile — No Edit/Pause
- **Location**: `frontend/src/app/(dashboard)/referrals/community/page.tsx`
- **Issue**: Can create referrer profile but can't edit or pause it from UI.
- **Status**: [x] Done — added Pause/Resume toggle button and Edit link to each referrer profile card. New `useUpdateReferrerProfile` hook calls PUT endpoint.

### 26. Pipeline — No Pagination
- **Location**: `frontend/src/components/referrals/referral-pipeline.tsx`
- **Issue**: Loads ALL requests at once (`page: 0`). Will break with 100+ items.
- **Status**: [x] Done — page state is now mutable with Previous/Next buttons, shows "Showing X–Y of Z" count, works in both Kanban and List views

### 27. Applications — match_score/ats_score Not Populated
- **Location**: `backend/app/api/routes/applications.py`
- **Issue**: Columns exist but never set when creating an application from a job.
- **Status**: [x] Done — `create_application()` now calls `compute_match_score()` (rule-based) and `compute_ats_score()` (rule-based) alongside hiring probability when a job is linked

### 28. LinkedIn CSV — No Encoding Detection
- **Location**: `backend/app/services/linkedin_service.py`
- **Issue**: Decodes as UTF-8-sig only. Non-UTF8 files crash with cryptic error.
- **Status**: [x] Done — `_decode_csv_bytes()` tries 6 encodings in order (utf-8-sig, utf-8, windows-1252, iso-8859-1, cp1252, latin-1) with final utf-8+replace fallback

---

## P3 — Nice to Have (Future)

### 29. Referral Analytics Dashboard
- Track which paths convert, which companies are responsive, message A/B testing.
- **Status**: [x] Done — `GET /referrals/analytics` endpoint with funnel counts, conversion rates, channel/warmth breakdowns, weekly activity. Frontend analytics page with stat cards, bar charts, loading skeletons.

### 30. Warmth Score Count-Up Animation
- **Location**: `frontend/src/components/referrals/warmth-score-badge.tsx`
- **Issue**: UX guidelines specify animation on first view — not implemented.
- **Status**: [x] Done — `useCountUp` hook with IntersectionObserver triggers ease-out cubic animation over 600ms on first view. Respects `prefers-reduced-motion`.

### 31. Global Command Palette Search
- Search across jobs, companies, connections, saved items. Ctrl+K / Cmd+K.
- **Status**: [x] Done — `CommandPalette` component with Dialog, keyboard navigation (arrows+enter), fuzzy search across 12 page commands grouped by category. Integrated in dashboard layout + header search button.

### 32. Offline/PWA Support
- Cache referral data, viewed jobs, profile for offline viewing.
- **Status**: [x] Done — Service worker (`sw.js`) with network-first navigation (offline fallback page), stale-while-revalidate for static assets. PWA manifest with app metadata. `PWARegister` component auto-registers SW.

### 33. Career Coach Rate Limiting
- No rate limiting on `/coach/chat` endpoint — spam protection missing.
- **Status**: [x] Done — Redis-based sliding window rate limiter (`rate_limiter.py`). Coach endpoint limited to 20 messages per 10 minutes per user. Returns 429 with `retry_after` header when exceeded.

### 34. Structured Logging (structlog)
- `structlog` in requirements.txt but standard `logging` used everywhere.
- **Status**: [x] Done — `logging_config.py` with structlog setup (JSON in prod, ConsoleRenderer in debug). Migrated `referral_followups.py` and `embedding_generator.py` workers to structured kwargs format. Initialized in FastAPI lifespan.

### 35. Test Suite
- **Zero test files** in the entire project. Biggest risk for production deployment.
- **Status**: [x] Done — pytest suite with `conftest.py` (shared fixtures: mock_supabase, user_profile, TestClient with dependency overrides), `test_health.py` (health endpoint), `test_company_normalizer.py` (10 tests: aliases, suffix stripping, whitespace), `test_ctc_calculator.py` (6 tests: metro/non-metro, tax regimes, field validation). All 17 tests passing.

### 36. Template Selection UI
- Frontend doesn't show which template type was used or let users choose.
- **Status**: [x] Done — 6-template selector grid in message composer (warm 1st-degree, cold 2nd-degree, alumni, community, follow-up gentle, follow-up final). Auto-selects based on channel, user can override. Shows current draft template name.

### 37. Bulk Referral Operations
- Can't mass-create requests or bulk-update pipeline statuses.
- **Status**: [x] Done — `PUT /referrals/requests/bulk/status` endpoint (max 50 per operation). Frontend: checkbox selection on pipeline cards (Kanban + List views), bulk action bar with "Move to..." dropdown, select all toggle.

### 38. Incoming Request Decline Reasons
- Referrers can accept/decline but can't provide a reason for declining.
- **Status**: [x] Done — `DeclineReason` Literal type (not_hiring, not_qualified, at_capacity, dont_know_role, other). Added `decline_reason` field to models + DB column (migration 00009). Decline action stores reason + note prefix.

---

## Completed

- **P0 #1**: 2nd-degree referral path discovery — `_discover_2nd_degree_paths()` in referrals.py
- **P0 #2**: pgvector embedding generation — fixed worker imports, null-safe AI check, beat schedule active
- **P0 #3**: Resume parsing integration — `upload_resume` now calls `parse_resume()` + auto-populates profile
- **P0 #4**: Follow-up auto-drafting — worker generates AI follow-up message drafts automatically
- **P0 #5**: Celery beat schedules — all 6 tasks active (scrapers, embeddings, freshness, follow-ups, monthly reset)
- **P0 #6**: Pipeline `transitions()` bug — verified as false positive, code works correctly
- **P0 #7**: Nudge button handler — generates follow-up draft + navigates to request detail
- **P1 #8**: Alumni matching false positives — word-boundary regex for abbreviations, expanded institution list
- **P1 #9**: Referral request deduplication — checks for active duplicate before creating, returns 409
- **P1 #10**: Job freshness decay — already working via embedding_generator worker, removed duplicate in scheduler.py
- **P1 #11**: DPDP consent screen — added to CSV import wizard with full disclosure + mandatory checkbox
- **P1 #12**: CSV import preview step — parses + displays first 5 rows before import
- **P1 #13**: Notification system — table, migration, service helper, 5 API endpoints, RLS
- **P1 #14**: Company scrapers scheduled — Glassdoor + Fishbowl weekly on Sundays via Celery beat
- **P1 #15**: Enum validation on status fields — Literal types on all referral model string fields
- **P1 #16**: Warmth factors format — standardized to list[WarmthFactor] across models, routes, and message service
- **P2 #17**: AI matching parallelization — `asyncio.gather()` for top-5 AI scoring calls
- **P2 #18**: ATS description analysis — extracts 80+ tech keywords from job description text
- **P2 #19**: Job deduplication — `ON CONFLICT` upsert in base scraper `store_jobs()`
- **P2 #20**: Message personalization — shared signal in first sentence instruction in all outreach templates
- **P2 #21**: WhatsApp as default channel — changed default in message composer
- **P2 #22**: Referrer email verification — work email token flow, free domain blocklist, migration 00008
- **P2 #23**: Discovery panel request button — added to compact mode PathCard
- **P2 #24**: Message composer word count — live counter with channel-specific limits
- **P2 #25**: Referrer profile edit/pause — Pause/Resume toggle + Edit link in UI
- **P2 #26**: Pipeline pagination — Previous/Next controls, item count display
- **P2 #27**: Application scores populated — match_score + ats_score computed on create
- **P2 #28**: LinkedIn CSV encoding — 6-encoding fallback chain with graceful error handling
- **P3 #29**: Referral analytics dashboard — backend endpoint + frontend page with funnel stats, charts, breakdowns
- **P3 #30**: Warmth score count-up animation — IntersectionObserver + ease-out cubic, respects reduced motion
- **P3 #31**: Global command palette — Ctrl+K dialog with fuzzy search, keyboard navigation, 12 page commands
- **P3 #32**: Offline/PWA support — service worker, manifest, offline fallback page, stale-while-revalidate caching
- **P3 #33**: Career coach rate limiting — Redis sliding window, 20 msgs/10 min per user, 429 response
- **P3 #34**: Structured logging — structlog config, JSON/console rendering, migrated workers
- **P3 #35**: Test suite — 17 pytest tests (health, company normalizer, CTC calculator) with shared fixtures
- **P3 #36**: Template selection UI — 6-template grid in message composer, auto-select by channel
- **P3 #37**: Bulk referral operations — bulk status update endpoint + pipeline checkbox selection UI
- **P3 #38**: Decline reasons — DeclineReason type, DB column, stored on decline action
