# RoleForge — Implementation Plan

## Vision
AI-powered job search copilot for the Indian market. Core differentiator: **Referral & Warm-Introduction Engine** — because cold applications in India convert at <3%, while referrals are 15x more likely to result in a hire.

## Outcome-Driven Approach
Optimize for **interviews**, not applications. Every feature is measured by whether it increases the user's probability of landing an interview.

---

## Priority Tiers

### P0 — Core Differentiator (Must Have)

#### 1. Referral & Warm-Introduction Engine
**Goal:** Increase interview conversion rate via warm introductions

**Two channels:**
- **LinkedIn Graph Analysis** — User imports LinkedIn connections via CSV export (primary) or optional Voyager sync (power users). System maps connections to target companies.
- **RoleForge Referrer Community** — Users opt-in as referrers for their company. Job seekers get matched to willing referrers. No monetary incentives in MVP (pay-it-forward model).

**Features:**
- Import LinkedIn connections (CSV parsing + company normalization)
- Referral path discovery per company/job (1st-degree, 2nd-degree, community)
- Warmth scoring algorithm (0-100, factors: alumni, mutual connections, tenure, department match)
- AI-generated personalized referral messages (6 templates: warm 1st-degree, cold 2nd-degree, alumni network, community referrer, gentle follow-up, final follow-up)
- Channel-aware formatting (LinkedIn DM, Email, WhatsApp)
- User reviews and sends manually (AI drafts, user sends)
- Referral pipeline tracking (Kanban: identified → drafted → sent → responded → referred → interview → hired)
- Follow-up reminders (7-day gentle, 14-day final)
- Community referrer opt-in/management (accept/decline requests)

**Metrics:** Referral-to-interview conversion rate, average warmth score of successful referrals, message send rate

---

#### 2. Job Aggregation Engine
**Goal:** Centralize India's fragmented job market (10+ portals)

**Sources:** Naukri, LinkedIn India, company career pages, startup job boards (Instahyre, Cutshort, AngelList India)

**Features:**
- Scraping + ingestion pipelines (Playwright + BeautifulSoup)
- Company name normalization (strip "Pvt Ltd", "Technologies", map abbreviations like TCS → Tata Consultancy Services)
- Cross-source deduplication (same job on Naukri + LinkedIn = 1 listing)
- Freshness scoring (penalize stale listings, surface recently posted)
- Scheduled scraping (Celery beat, every 6 hours)

**Metrics:** Total active listings, dedup hit rate, freshness distribution

---

#### 3. Resume Parsing & Profile Engine + ATS Score
**Goal:** Build structured candidate profile with actionable resume feedback

**Features:**
- Resume upload (PDF/DOCX) and AI parsing to structured data
- Skill extraction (explicit + inferred from experience)
- Experience classification (years, seniority, domain)
- Preference capture (location, salary LPA, remote, company type, fresher toggle)
- **ATS Score per job** — "Your resume scores 74/100 for this job. Fix these 3 things to reach 90+."
- Keyword gap analysis (missing skills from JD)

**Metrics:** Profile completion rate, ATS score improvement over time

---

#### 4. AI Matching Engine
**Goal:** Show best-fit jobs with explainability

**Features:**
- Skill similarity scoring (vector embeddings via pgvector)
- Semantic resume ↔ JD matching
- Experience weighting (years, domain relevance)
- Location + salary + remote preference filtering
- Match score (0-100) with reasoning (strengths + gaps)
- Combined signal: "92% match AND Hot referral path available"

**Metrics:** Click-through rate on matched jobs, apply rate on top-10 matches

---

### P1 — High Impact (Should Have)

#### 5. Job Search CRM (Unified Pipeline)
**Goal:** Reduce anxiety (79% of seekers experience it) through visibility

**Features:**
- Unified pipeline: Saved → Applied → Referred → Interview → Offer / Rejected
- Merges referral tracking + application tracking into one view
- Notes per job
- Status stage tracking with timestamps
- Follow-up reminders (referral + application)
- Dashboard stats: active applications, response rate, stage distribution

**Why P1 not P0:** Depends on job aggregation + referral engine being functional first. But ship immediately after P0.

---

#### 6. Application Copilot
**Goal:** Improve application quality (not quantity)

**Features:**
- Resume tailoring per job (highlight relevant skills, reorder sections)
- ATS keyword optimization suggestions
- Smart autofill for application forms (controlled, non-spam)
- Optional cover letter generation (lower priority — declining relevance in India)

**Non-goal:** Mass auto-apply. Indian platforms actively detect and penalize bots.

---

#### 7. Job Normalization + CTC Calculator
**Goal:** Clean inconsistent data + solve India's #1 salary pain point

**Features:**
- Parse raw JDs → standardized roles, skills, experience
- Infer missing salary ranges from similar listings
- **CTC-to-In-Hand Calculator** on every job card:
  - Input: CTC in LPA, city
  - Output: estimated monthly in-hand (after PF, gratuity, tax, HRA)
  - Example: "CTC: ₹15 LPA | Est. In-hand: ₹1.05L/month (Bangalore)"
- CTC breakup visualization (base, HRA, PF, gratuity, bonus, stocks)

**Why this matters:** In-hand is typically 60-75% of CTC. A ₹1 crore CTC = only ₹5.69L/month in-hand. This confusion is the #1 salary complaint.

---

#### 8. WhatsApp Integration
**Goal:** Meet users where they are (90-98% open rate vs 20-25% email)

**Features:**
- Job alerts via WhatsApp (new matches above threshold)
- Referral follow-up reminders via WhatsApp
- Quick actions: "Interested / Not Interested / Save for Later"
- Daily digest of new matched jobs

**Why P1:** WhatsApp Business API requires approval + cost per message. Ship after core features are validated.

---

#### 9. Hiring Probability Score
**Goal:** Help users prioritize efforts with a single "your chances" number

**Features:**
- Composite score combining: match score + referral warmth + company responsiveness + role competitiveness
- Display: "You have a **73% chance** of getting an interview" (Match: 88, Referral: Hot, Company: Medium)
- Prioritization: "Focus on these 5 jobs where your probability is highest"

**Why P1:** Low marginal effort once match scores and warmth scores exist. High perceived value.

---

### P2 — Differentiation Layer (Good to Have)

#### 10. Salary Intelligence Engine
**Goal:** Solve salary opacity beyond CTC calculator

**Features:**
- Role + city + experience salary benchmarks
- Scrape from AmbitionBox, Glassdoor India, levels.fyi India
- "You're being offered ₹18 LPA. Market range for this role in Bangalore: ₹15-22 LPA"
- Salary negotiation context for career coach

---

#### 11. Company Insights
**Goal:** Build trust and prep candidates

**Features:**
- Glassdoor/Fishbowl scraping (reviews, ratings, interview experiences)
- Hiring activity signals (are they actively hiring? growing or shrinking?)
- Interview question banks per company
- Lightweight display: rating + top 3 pros/cons + "Preparing for interview at X?" link

---

#### 12. AI Career Coach
**Goal:** 24/7 career guidance with Indian market context

**Features:**
- Chat-based AI assistant (streaming responses)
- Contexts: general career advice, interview prep (company-specific), salary negotiation (with Indian benchmarks)
- Resume feedback and improvement suggestions
- Campus placement prep for freshers

---

### P3 — Expansion (Later Stage)

#### 13. Semi-Automated Applications
- User-approved auto-fill on Naukri/LinkedIn (not mass-apply)
- Batch operations with safeguards and daily caps

#### 14. Network Graph Expansion
- Extended connection discovery beyond 1st/2nd degree
- Smart introduction chains (A → B → C path to target)

#### 15. Mobile App
- Lightweight mobile-first interface (React Native or PWA)
- Push notifications for responses, referral updates, follow-ups

#### 16. Regional Language Support
- Hindi + top regional languages in UI and AI interactions
- Regional resume templates

---

## Non-Goals (Avoid Building)
- Generic job board (Naukri has 100M+ users — can't compete on volume)
- Mass apply bots (platforms actively detect and penalize; Apna scaled to 35M users but revenue fell 33%)
- Cover letter generation as a primary feature (declining relevance)
- Full salary database early (AmbitionBox/Glassdoor already dominate)
- Complex automation without user consent

---

## Implementation Phases

### Phase 1: Scaffolding + Auth + Profile (Week 1-2)
**Delivers:** Working monorepo with auth, profile management, resume upload

**Backend:**
- `backend/requirements.txt` — all Python dependencies
- `backend/app/main.py` — FastAPI app with CORS, health check, lifespan
- `backend/app/config.py` — pydantic-settings (SUPABASE_URL, SUPABASE_KEY, AI_PROVIDER, REDIS_URL)
- `backend/app/db/supabase.py` — Supabase client singleton
- `backend/app/models/user.py` — Profile Pydantic schemas
- `backend/app/api/routes/profile.py` — CRUD for profiles + resume upload to Supabase Storage
- `backend/app/api/deps.py` — get_current_user (validates Supabase JWT from Authorization header)

**Frontend:**
- Initialize Next.js 15 with App Router, TypeScript, Tailwind CSS
- Install shadcn/ui components
- `src/lib/supabase/client.ts` — browser Supabase client
- `src/lib/supabase/server.ts` — server-side Supabase client (for SSR)
- `src/middleware.ts` — auth middleware (redirect unauthenticated to login)
- `src/app/(auth)/login/page.tsx` — email/password + LinkedIn OAuth
- `src/app/(auth)/signup/page.tsx` — registration with fresher toggle
- `src/app/(dashboard)/layout.tsx` — sidebar + header + auth guard
- `src/app/(dashboard)/profile/page.tsx` — profile form + resume upload + parsed preview
- `src/components/layout/Sidebar.tsx`, `Header.tsx`
- `src/lib/api.ts` — typed fetch wrapper for backend API

**Infra:**
- `docker-compose.yml` — backend (uvicorn) + redis + celery worker
- Supabase project: create tables (profiles), RLS policies, storage bucket (resumes), LinkedIn OIDC provider
- `.env.example` — document all required env vars

**Verify:** Sign up via email + LinkedIn OAuth, log in, fill profile, upload resume, see parsed data in Supabase dashboard.

---

### Phase 2: Job Aggregation + Listings UI (Week 3-4)
**Delivers:** Scraped jobs from Indian portals, browsable with filters

**Backend:**
- `backend/app/services/company_normalizer.py` — normalize company names (shared utility, critical for referrals later)
- `backend/app/scrapers/base.py` — BaseScraper ABC with rate limiting, retry, proxy rotation, error handling
- `backend/app/scrapers/naukri.py` — Naukri.com scraper (Playwright for JS-rendered content)
- `backend/app/scrapers/linkedin.py` — LinkedIn India jobs scraper
- `backend/app/scrapers/scheduler.py` — Celery beat schedule (scrape every 6 hours)
- `backend/app/models/job.py` — Job Pydantic models (includes company_normalized, freshness_score)
- `backend/app/api/routes/jobs.py` — GET /jobs (paginated, filterable by location/salary/experience/remote/fresher), GET /jobs/{id}
- Deduplication logic: match on (title_normalized + company_normalized + location) across sources

**Frontend:**
- `src/app/(dashboard)/jobs/page.tsx` — job listing grid with filter sidebar
- `src/app/(dashboard)/jobs/[id]/page.tsx` — job detail page (description, requirements, salary, source link)
- `src/components/jobs/JobCard.tsx` — compact card: title, company, location, salary in LPA, freshness badge, source icon
- `src/components/jobs/JobFilters.tsx` — filters: city (multi-select), min/max LPA, experience range, remote toggle, "Fresher Jobs" toggle
- `src/components/jobs/SalaryDisplay.tsx` — renders salary in LPA format with CTC caveat

**Supabase:** Create jobs table with indexes on company_normalized, location, salary, experience, is_active.

**Verify:** Run scraper manually (`celery -A app.scrapers.scheduler call scrape_naukri`), verify jobs in DB, browse listings with filters in UI, confirm deduplication works.

---

### Phase 3: AI Matching + ATS Score (Week 5-6)
**Delivers:** Personalized job recommendations with match scores + resume ATS scoring

**Backend:**
- `backend/app/services/ai/base.py` — AIProvider ABC (chat, chat_stream, embed, analyze_resume)
- `backend/app/services/ai/claude.py` — Claude implementation (anthropic SDK)
- `backend/app/services/ai/openai_provider.py` — OpenAI implementation (openai SDK)
- `backend/app/services/ai/factory.py` — get_ai_provider() from AI_PROVIDER env var
- `backend/app/services/resume.py` — parse PDF/DOCX to structured data (skills, experience, education)
- `backend/app/services/matching.py` — compute match scores: embedding similarity (pgvector) + rule-based signals (location, experience, skills overlap, salary fit)
- `backend/app/services/ats_scorer.py` — score resume against specific JD (keyword coverage, format quality, section completeness)
- Update `backend/app/api/routes/jobs.py` — POST /jobs/match (personalized ranked results), GET /jobs/{id}/ats-score
- Enable pgvector extension in Supabase, add embedding column to jobs table
- Background task: generate embeddings for new jobs on scrape

**Frontend:**
- `src/app/(dashboard)/dashboard/page.tsx` — personalized dashboard: top matched jobs, match score badges, "X new jobs match your profile"
- `src/components/jobs/MatchScore.tsx` — circular percentage with color coding + tooltip showing strengths/gaps
- `src/components/jobs/ATSScore.tsx` — "Your resume scores 74/100 for this job" with actionable fix suggestions
- Add match scores to JobCard on listings page

**Verify:** Upload resume, navigate to dashboard, see ranked jobs with match scores. Click a job, see ATS score with improvement suggestions.

---

### Phase 4: Referral Engine — Core (Week 7-9)
**Delivers:** LinkedIn connection import, referral path discovery, warmth scoring, pipeline tracking

**Backend:**
- `backend/app/models/referral.py` — ReferralConnection, ReferrerProfile, ReferralRequest, MessageDraft Pydantic schemas
- `backend/app/services/linkedin_service.py`:
  - `parse_linkedin_csv()` — parse "Download Your Data" CSV (First Name, Last Name, Email Address, Company, Position, Connected On)
  - Handle encoding issues (UTF-8 BOM), empty fields, column name variations
  - Normalize company names using company_normalizer
  - Bulk upsert into referral_connections
  - Optional: Voyager-based sync behind consent wall (rate-limited, 1 req/3s)
- `backend/app/services/warmth_scoring.py`:
  - Score 0-100 based on weighted factors (see architecture.md for full scoring table)
  - Tier classification: Hot (≥70), Warm (≥40), Cool (<40)
  - Returns WarmthResult: score, factors breakdown, tier
  - Alumni matching with Indian institution name normalization (IIT Bombay = IITB = Indian Institute of Technology Bombay)
- `backend/app/services/referral_tracking_service.py`:
  - State machine: identified → message_drafted → message_sent → response_received → referral_submitted → interview_secured → hired
  - Side states: expired, declined, rejected
  - Follow-up scheduling: message_sent + 7 days → gentle follow-up, + 14 days → final follow-up, + 21 days → auto-expire
- `backend/app/api/routes/referrals.py`:
  - POST /referrals/connections/import/csv — upload + parse LinkedIn CSV
  - GET /referrals/connections — list imported connections (paginated, searchable)
  - GET /referrals/discover/{company_slug} — find all referral paths to a company
  - GET /referrals/discover/job/{job_id} — find paths for a specific job
  - POST /referrals/requests — create referral request
  - GET /referrals/requests — list requests (filterable by status, company)
  - PUT /referrals/requests/{id}/status — advance pipeline status
  - GET /referrals/dashboard — aggregated stats (counts by status, conversion funnel)
  - GET /referrals/follow-ups — pending follow-up reminders

**Frontend:**
- `src/types/referral.ts` — TypeScript interfaces mirroring backend models
- `src/hooks/use-referrals.ts` — TanStack Query hooks for all referral endpoints
- `src/app/(dashboard)/referrals/page.tsx` — referral pipeline dashboard (Kanban board)
- `src/app/(dashboard)/referrals/discover/page.tsx` — search referral paths by company
- `src/app/(dashboard)/referrals/connections/page.tsx` — manage imported connections (table with search)
- `src/app/(dashboard)/referrals/connections/import/page.tsx` — CSV import wizard:
  1. Instructions + screenshots of LinkedIn export process + direct link
  2. File upload dropzone
  3. Preview parsed connections (table)
  4. Confirm + import
  5. Summary: "X connections imported, Y match companies in your saved jobs"
- `src/components/referrals/referral-discovery-panel.tsx` — ranked paths grouped by channel:
  - "Your Network" (1st-degree connections at company)
  - "Through Your Network" (2nd-degree via shared signals)
  - "Community Referrers" (opt-in members)
  - Each path: name, title, warmth badge, shared signals (alumni tag, employer tag), [Request Referral] button
- `src/components/referrals/warmth-score-badge.tsx` — circular badge, color-coded (green/amber/red), hover shows factor breakdown
- `src/components/referrals/connection-import-wizard.tsx` — step-by-step wizard component
- `src/components/referrals/referral-pipeline.tsx` — Kanban board with drag status transitions
- **Integration:** Add `<ReferralDiscoveryPanel compact />` to `jobs/[id]/page.tsx` showing top 2-3 paths + "See All" link
- **Sidebar:** Add "Referrals" nav section (Dashboard, Discover, Connections, Community)

**Supabase:** Create referral_connections, referrer_profiles, referral_requests, message_drafts tables with indexes + RLS policies.

**Verify:** Import LinkedIn CSV → browse connections → navigate to job detail → see ranked referral paths → create referral request → track on Kanban → see follow-up reminders after 7 days.

---

### Phase 5: Referral Engine — AI Messaging + Community (Week 10-11)
**Delivers:** AI-drafted referral messages + community referrer marketplace

**Backend:**
- `backend/app/services/ai/prompts/referral.py` — 6 prompt templates with shared system prompt (Indian business communication norms, channel-aware formatting)
- `backend/app/services/referral_message_service.py`:
  - Context assembly: user profile + connection details + target job + relationship signals
  - Call AI provider with assembled prompt
  - Support regeneration with user feedback ("make it shorter", "more formal")
- `backend/app/api/routes/referral_messages.py`:
  - POST /referrals/messages/generate — generate AI draft
  - PUT /referrals/messages/{id} — save user edits
  - POST /referrals/messages/{id}/regenerate — regenerate with tweaks
  - PUT /referrals/messages/{id}/finalize — mark finalized + record send channel
- `backend/app/api/routes/referrer_community.py`:
  - POST /referrals/referrer-profile — create referrer profile (opt-in)
  - GET /referrals/referrer-profile — get own profiles
  - PUT /referrals/referrer-profile/{id} — update
  - GET /referrals/referrer-profile/{id}/requests — view incoming requests
  - PUT /referrals/referrer-profile/{id}/requests/{req_id} — accept/decline
- `backend/app/workers/referral_followups.py` — daily Celery task (9 AM IST): query overdue follow-ups, create in-app notifications, auto-generate follow-up message drafts

**Frontend:**
- `src/app/(dashboard)/referrals/requests/[id]/page.tsx` — request detail + message composer
- `src/app/(dashboard)/referrals/community/page.tsx` — browse community referrers by company
- `src/app/(dashboard)/referrals/community/opt-in/page.tsx` — become a referrer form
- `src/components/referrals/message-composer.tsx`:
  - Context summary card (who, for what role, relationship)
  - Channel selector: LinkedIn DM / Email / WhatsApp
  - Template type (auto-selected, overridable)
  - [Generate Message] button → editable text area with AI draft
  - [Regenerate] with optional feedback input
  - [Copy to Clipboard] button
  - [Mark as Sent] → advances referral status
- `src/components/referrals/referrer-opt-in-form.tsx` — company autocomplete, title, department, preferences, bio, monthly cap
- `src/components/referrals/referrer-request-card.tsx` — candidate snapshot for referrers (skills, headline, match to role) + Accept/Decline buttons

**Verify:** Click "Request Referral" → AI generates personalized message → user edits, copies, marks as sent → follow-up reminder appears after 7 days. Separately: user opts in as referrer → receives request → accepts.

---

### Phase 6: CRM + Job Normalization + CTC Calculator (Week 12-13)
**Delivers:** Unified application pipeline, clean job data, CTC transparency

**Backend:**
- `backend/app/models/application.py` — Application Pydantic models
- `backend/app/api/routes/applications.py` — CRUD for applications, status transitions, notes
- `backend/app/services/job_normalizer.py` — parse raw JDs → standardized roles/skills/experience, infer missing salary ranges
- `backend/app/services/ctc_calculator.py`:
  - Input: CTC amount (LPA), city, regime (old/new tax)
  - Compute: basic (40-50% of CTC), HRA (city-dependent), PF (employer + employee), gratuity, professional tax, income tax
  - Output: monthly in-hand, annual in-hand, full breakup
- `backend/app/api/routes/salary.py` — GET /salary/ctc-breakup?ctc=15&city=bangalore

**Frontend:**
- `src/app/(dashboard)/applications/page.tsx` — unified pipeline (Saved → Applied → Referred → Interview → Offer/Rejected)
- `src/components/applications/ApplicationPipeline.tsx` — Kanban or table view with filters
- `src/components/jobs/CTCCalculator.tsx` — inline widget on every job card/detail: "CTC: ₹15 LPA | Est. In-hand: ₹1.05L/month (Bangalore)" with expandable breakup
- Merge referral pipeline into application pipeline (referral becomes a property of an application, not a separate tracker)

**Verify:** Save a job → apply → track status → see CTC breakup → add notes → filter by stage.

---

### Phase 7: Company Insights + Career Coach (Week 14-16)
**Delivers:** Company prep data + AI career assistant

**Backend:**
- `backend/app/scrapers/glassdoor.py` — scrape reviews, ratings, interview experiences, salary data
- `backend/app/scrapers/fishbowl.py` — scrape discussion threads, company insights
- `backend/app/models/company.py`, `chat.py`
- `backend/app/api/routes/companies.py` — GET /companies/{slug}/insights
- `backend/app/services/coach.py` — system prompts for contexts: general career, interview prep (inject company insights), salary negotiation (inject CTC data + benchmarks)
- `backend/app/api/routes/coach.py` — POST /coach/chat (SSE streaming), GET /coach/sessions

**Frontend:**
- `src/app/(dashboard)/companies/[slug]/page.tsx` — company insights page
- `src/components/companies/CompanyCard.tsx` — rating, pros/cons, hiring activity
- `src/components/companies/InterviewExperiences.tsx` — interview Q&A list
- `src/components/companies/SalaryBenchmark.tsx` — role-wise LPA ranges
- `src/app/(dashboard)/coach/page.tsx` — chat interface
- `src/components/chat/ChatWindow.tsx`, `ChatMessage.tsx`, `ContextPicker.tsx`
- Link from job detail: "Preparing for interview at {Company}?" → company insights + coach

**Verify:** Browse company page → see Glassdoor data → open coach → ask for interview tips for that company → get context-aware responses.

---

### Phase 8: Fresher-Specific Flows (Week 17-18)
**Delivers:** Tailored experience for 0-experience candidates (68-72% of employers hiring freshers)

- Fresher onboarding flow (skip work experience, focus on projects/internships/certifications/skills)
- Fresher resume templates optimized for campus placements
- "Fresher Jobs" prominent filter + dedicated section on dashboard
- Warmth scoring adjustments: weight alma mater 2x for freshers (they lack professional connections)
- Alumni network paths prioritized in referral discovery for freshers
- Campus placement prep in career coach (aptitude, coding rounds, HR questions)
- ATS score calibrated for fresher resumes (projects/internships weighted higher than work experience)

**Verify:** Sign up as fresher → see tailored onboarding → browse fresher jobs → see alumni-weighted referral paths → use campus prep coach.

---

### Phase 9: Hiring Probability Score (Week 19)
**Delivers:** Single "your chances" number combining all signals

- Composite: match_score (40%) + referral_warmth (30%) + company_responsiveness (20%) + role_competitiveness (10%)
- Display on every job card: "73% chance of interview"
- Prioritization view: "Focus on these 5 jobs where your probability is highest"
- Company responsiveness derived from: community data (did referrals at this company lead to interviews?) + hiring activity signals

**Verify:** Browse jobs → see probability scores → verify they correlate with match + referral data → check prioritization suggestions.

---

## Run Locally
```bash
# Backend + Redis + Celery
docker-compose up

# Frontend
cd frontend && npm run dev
```

## End-to-End Test Flow
1. Sign up via LinkedIn OAuth → complete profile → upload resume
2. See AI-matched jobs with match scores + ATS scores
3. Browse jobs with LPA salary filters, CTC calculator on every card
4. On job detail: see "Referral Paths" section with warmth-scored connections
5. Import LinkedIn connections CSV → enriched discovery results
6. Request referral → AI drafts personalized message → copy to clipboard → mark as sent
7. Track everything in unified pipeline (applications + referrals)
8. Get follow-up reminders → send follow-up via WhatsApp
9. Prep for interview using company insights + AI career coach
10. Fresher users get tailored flows throughout
