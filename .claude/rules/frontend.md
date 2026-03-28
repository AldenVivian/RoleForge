# Frontend Rules — RoleForge

## Stack
- **Framework**: Next.js 15 (App Router, React Server Components)
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS v4 + shadcn/ui components
- **State**: TanStack Query for server state, Zustand only if client state is needed
- **Auth**: Supabase Auth via `@supabase/ssr`
- **HTTP**: Typed fetch wrapper (`src/lib/api.ts`) for backend API calls

## Project Structure
```
frontend/src/
├── app/                    # App Router — pages and layouts only
│   ├── (auth)/             # Public: login, signup
│   ├── (dashboard)/        # Authenticated: all app pages
│   ├── layout.tsx          # Root layout (fonts, providers)
│   └── page.tsx            # Landing page
├── components/
│   ├── ui/                 # shadcn/ui primitives (Button, Input, Card, etc.)
│   ├── layout/             # Sidebar, Header, Footer
│   ├── jobs/               # Job-specific (JobCard, JobFilters, MatchScore)
│   ├── referrals/          # Referral-specific (DiscoveryPanel, WarmthBadge, MessageComposer)
│   ├── applications/       # ApplicationPipeline
│   ├── chat/               # ChatWindow, ChatMessage
│   ├── companies/          # CompanyCard, InterviewExperiences
│   └── profile/            # ResumeUpload, SkillTags
├── lib/
│   ├── supabase/
│   │   ├── client.ts       # createBrowserClient()
│   │   └── server.ts       # createServerClient() for SSR/RSC
│   ├── api.ts              # Backend API typed fetch wrapper
│   └── utils.ts            # Shared utilities (cn, formatSalary, etc.)
├── hooks/                  # Custom hooks (use-referrals, use-jobs, etc.)
├── types/                  # Shared TypeScript interfaces
└── middleware.ts            # Supabase auth session refresh
```

## Conventions

### File Naming
- Components: `kebab-case.tsx` (e.g., `job-card.tsx`, `warmth-score-badge.tsx`)
- Pages: `page.tsx` inside route directories
- Hooks: `use-<name>.ts` (e.g., `use-referrals.ts`)
- Types: `<domain>.ts` (e.g., `referral.ts`, `job.ts`)

### Component Rules
- Use **React Server Components** by default. Add `"use client"` only when the component needs interactivity (state, effects, event handlers, browser APIs).
- Co-locate loading.tsx, error.tsx, and not-found.tsx in route directories when needed.
- Keep components focused — one component per file, max ~150 lines. Extract sub-components when growing.
- Props interfaces go in the same file as the component, not in `types/`.
- Use `cn()` utility (from `lib/utils.ts`) for conditional class merging.

### Data Fetching
- **Server Components**: Fetch data directly using the backend API or Supabase server client. No useEffect for data loading.
- **Client Components**: Use TanStack Query hooks from `hooks/` directory. Never raw fetch in useEffect.
- All backend API calls go through `lib/api.ts` — never hardcode URLs.
- API responses are typed — define response types in `types/`.

### Supabase Client Usage
- **Browser** (client components): `import { createBrowserClient } from '@/lib/supabase/client'`
- **Server** (RSC, route handlers, middleware): `import { createServerClient } from '@/lib/supabase/server'`
- Never import the browser client in server components or vice versa.

### Auth
- Auth state managed by Supabase client SDK + middleware for session refresh.
- `middleware.ts` refreshes the Supabase session on every request.
- `(dashboard)/layout.tsx` checks auth and redirects to `/login` if unauthenticated.
- Never store tokens manually — Supabase handles cookie-based sessions.

### Styling
- Tailwind utility classes for all styling. No CSS modules, no styled-components.
- Use shadcn/ui components for all primitives (Button, Input, Card, Dialog, etc.). Install via `npx shadcn@latest add <component>`.
- Design tokens via Tailwind config (colors, spacing, etc.).
- Mobile-responsive by default (`sm:`, `md:`, `lg:` breakpoints).
- Dark mode: use `dark:` variant. Support both themes from the start.

### Indian Market Specifics
- Salary always displayed in **LPA** (Lakhs Per Annum) format. Use `formatSalaryLPA()` from utils.
- CTC breakup shown alongside salary where available.
- "Fresher" is a first-class filter/badge — not hidden behind "0 years experience".
- City names use Indian conventions: "Bangalore" (not "Bengaluru" unless user preference), "Mumbai", "Delhi NCR".

### Error Handling
- Use error.tsx boundaries for page-level errors.
- Toast notifications (via shadcn/ui Sonner) for action feedback (success/error).
- Form validation with Zod schemas + React Hook Form.
- Never swallow errors silently — always surface to the user or log.

### Performance
- Use `next/image` for all images (lazy loading, optimization).
- Use `next/link` for all internal navigation (prefetching).
- Paginate all list views (jobs, connections, applications). Never load unbounded lists.
- Virtualize long lists (>100 items) with `@tanstack/react-virtual`.

### Testing
- Unit tests: Vitest + React Testing Library for components.
- Test user-visible behavior, not implementation details.
- Test files co-located: `component.test.tsx` next to `component.tsx`.
