# Database Rules — RoleForge

## Stack
- **Provider**: Supabase (managed PostgreSQL 15+)
- **Extensions**: pgvector (semantic search), pg_trgm (fuzzy text search)
- **Auth**: Supabase Auth (auth.users table, JWT-based)
- **Storage**: Supabase Storage (resume files)
- **Realtime**: Supabase Realtime (future: live application status updates)

## Schema Management

### Migrations
- All schema changes go in `supabase/migrations/` as numbered SQL files.
- Naming: `NNNNN_description.sql` (e.g., `00001_profiles.sql`, `00003_referral_engine.sql`).
- Migrations are forward-only — never edit a committed migration. Create a new one to alter.
- Each migration is idempotent where possible (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`).
- Apply migrations via Supabase CLI: `supabase db push` or `supabase migration up`.

### Tables
Core tables in dependency order:
1. `profiles` — extends auth.users with application-specific fields
2. `jobs` — aggregated job listings from all sources
3. `companies` — enriched company data (Glassdoor, Fishbowl)
4. `referral_connections` — user's imported LinkedIn connections
5. `referrer_profiles` — community members who opt-in to refer
6. `referral_requests` — referral attempt tracking
7. `message_drafts` — AI-generated referral messages
8. `applications` — unified job application tracking
9. `chat_sessions` — AI career coach conversations

## Conventions

### Naming
- Tables: `snake_case`, plural (e.g., `referral_requests`, `chat_sessions`).
- Columns: `snake_case` (e.g., `company_normalized`, `created_at`).
- Primary keys: always `id UUID DEFAULT gen_random_uuid()`.
- Foreign keys: `<referenced_table_singular>_id` (e.g., `user_id`, `job_id`).
- Timestamps: `created_at TIMESTAMPTZ DEFAULT now()`, `updated_at TIMESTAMPTZ DEFAULT now()`.
- Boolean columns: `is_<adjective>` (e.g., `is_active`, `is_fresher`, `is_remote`).
- Normalized text: `<field>_normalized` (e.g., `company_normalized`) — always lowercase, stripped.

### Data Types
- IDs: `UUID` (never serial/integer).
- Money/salary: `DECIMAL` in LPA (Lakhs Per Annum). Never store in paisa or USD.
- Arrays: `TEXT[]` for simple lists (skills, pros, cons).
- Complex nested data: `JSONB` (education, work_experience, ctc_breakup, status_history).
- Timestamps: `TIMESTAMPTZ` (always timezone-aware, stored in UTC, displayed in IST).
- Embeddings: `VECTOR(1536)` via pgvector extension.

### Indexes
- Every foreign key gets an index.
- Composite indexes for common query patterns (e.g., `(user_id, company_normalized)`).
- Partial indexes where appropriate (e.g., `WHERE is_active = true`).
- GIN indexes for full-text search (`to_tsvector`).
- IVFFlat indexes for vector similarity search.
- Name format: `idx_<table>_<columns>` (e.g., `idx_jobs_company`, `idx_connections_user_company`).

### Row Level Security (RLS)
**Every table MUST have RLS enabled.** This is non-negotiable.

Patterns:
- **User-owned data** (profiles, connections, requests, applications, chat_sessions):
  ```sql
  CREATE POLICY "Users manage own data" ON <table> FOR ALL USING (auth.uid() = user_id);
  ```
- **Publicly readable** (jobs, companies):
  ```sql
  CREATE POLICY "Authenticated read" ON <table> FOR SELECT USING (auth.uid() IS NOT NULL);
  ```
- **Discoverable** (referrer_profiles):
  ```sql
  CREATE POLICY "Active referrers visible" ON referrer_profiles FOR SELECT USING (is_active = true);
  ```
- **Cross-user visibility** (referral_requests visible to target referrer):
  ```sql
  CREATE POLICY "Referrers see incoming" ON referral_requests FOR SELECT
      USING (referrer_profile_id IN (SELECT id FROM referrer_profiles WHERE user_id = auth.uid()));
  ```

### Supabase Client Usage (Backend)
- **Anon key**: Used for operations that respect RLS (user-scoped queries).
- **Service role key**: Used for admin operations (scraper writes, background jobs, cross-user queries). Handle with care.
- Always pass the user's JWT when making user-scoped queries so RLS applies correctly.

### Data Integrity
- Use foreign key constraints with appropriate `ON DELETE` behavior:
  - `CASCADE`: when child data is meaningless without parent (connections → user).
  - `SET NULL`: when child can exist independently (applications → job).
- Use `UNIQUE` constraints to prevent duplicates (e.g., one referrer profile per company per user).
- Use `CHECK` constraints for enum-like columns where practical.
- Use `GENERATED ALWAYS AS ... STORED` for derived columns (e.g., full_name from first + last).

### Supabase Storage
- Bucket: `resumes` (private, authenticated access only).
- Path pattern: `{user_id}/{timestamp}_{filename}` (prevents collisions).
- Accepted types: PDF, DOCX only. Max size: 10MB.
- Storage policies: users can only read/write their own files.

### Query Patterns
- Always paginate list queries (`LIMIT` + `OFFSET` or cursor-based).
- Use `company_normalized` (not `company_name`) for matching across tables.
- Deduplication: match on `(title_normalized, company_normalized, location)` for jobs.
- Warmth scoring joins: `referral_connections` matched to `jobs` via `company_normalized`.
- Vector search: `ORDER BY embedding <=> query_embedding LIMIT 20` for semantic matching.

### Indian Market Data Conventions
- Salary: stored as `DECIMAL` in LPA. Column names: `salary_min_lpa`, `salary_max_lpa`.
- CTC breakup: JSONB with keys `{base, hra, pf, gratuity, bonus, stocks, special_allowance}`.
- Experience: `INTEGER` years. `0` = fresher. Combined with `is_fresher BOOLEAN` flag.
- Location: city-level granularity ("Bangalore", "Mumbai", "Delhi NCR", "Hyderabad", "Pune", "Chennai").
- Institution names: store raw + use application-level normalization for matching (IIT Bombay = IITB).

### Backup & Safety
- Supabase handles automated daily backups (Pro plan).
- Never run destructive DDL (DROP TABLE, TRUNCATE) without explicit confirmation.
- Use soft deletes where appropriate (`is_active = false`) instead of hard DELETE.
- Test migrations against a staging Supabase project before applying to production.
