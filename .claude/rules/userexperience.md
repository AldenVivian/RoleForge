# RoleForge — User Experience Guidelines

## Design Philosophy
RoleForge is an AI-powered job copilot, not a job board. Every screen reduces anxiety and increases the probability of landing an interview. Design for **action over information** — every data point leads to a next step.

**Core Principles:**
- **Mobile-first, always** — 78%+ of Indian internet users browse on mobile
- **AI-transparent** — show reasoning behind scores and suggestions; let users override
- **Speed over polish** — perceived performance matters more than pixel-perfection; target <200ms filter updates, <200KB initial page loads
- **Accessibility-native** — WCAG 2.2 AA compliance is a baseline, not a stretch goal
- **India-context-aware** — LPA salary format, CTC breakups, "Fresher" as first-class concept, WhatsApp as primary share channel

---

## Design System

### Tailwind CSS v4 + shadcn/ui
- **CSS-first configuration** — all theme tokens defined in `globals.css` via `@theme`, no `tailwind.config.js`
- **Color space**: OKLCH for perceptual uniformity; CSS variables in bare HSL format for opacity modifier support (`bg-primary/50`)
- **shadcn/ui v2**: every primitive has `data-slot` attribute for styling; never modify source directly — create wrapper components
- **Class merging**: always use `cn()` utility for conditional classes
- **Tree shaking**: only import used shadcn components; use component-level code splitting

### Color Palette
```css
/* globals.css — semantic tokens */
--primary:        /* Brand blue — trust, professionalism */
--primary-foreground:
--secondary:      /* Warm neutral — supporting actions */
--accent:         /* Green — success, progress, "hot" referrals */
--destructive:    /* Red — errors, rejections, expired items */
--warning:        /* Amber — "warm" referrals, pending states */
--muted:          /* Grey — disabled, secondary text, cool referrals */
--background:
--foreground:
--card:
--card-foreground:
--border:
--ring:
```

### Dark Mode
- **Three-way toggle**: Light / Dark / System (via `next-themes`)
- **Class-based**: `darkMode: 'class'` — manual toggle control, not media-query-based
- Store preference in `localStorage`; respect OS `prefers-color-scheme` when set to "system"
- Add `transition-colors duration-200` for smooth theme switching
- Don't just invert — design intentional dark palettes with tested contrast ratios (4.5:1 minimum for text)
- Test images, illustrations, and score badges in both themes
- Prevent SSR flash: `next-themes` `ThemeProvider` with `attribute="class"` and `suppressHydrationWarning` on `<html>`

### Typography
- **Font**: System font stack for performance; consider Inter or Geist for brand consistency
- **Scale**: Tailwind default scale — `text-sm` (body), `text-base` (emphasis), `text-lg` (headings), `text-2xl`/`text-3xl` (page titles)
- **Line height**: Relaxed for readability on mobile (`leading-relaxed` for body text)
- **Indian numeral formatting**: Use Indian numbering system where appropriate (1,00,000 not 100,000 for salary displays)

### Spacing & Layout
- **8px grid** — all spacing in multiples of 8 (Tailwind: `p-2`, `p-4`, `p-6`, `p-8`)
- **Max content width**: `max-w-7xl` for dashboard, `max-w-4xl` for forms/detail pages
- **Bento box layouts** for dashboard — compartmentalized cards that translate smoothly from desktop grid to mobile stack
- **Consistent gutters**: `gap-4` (mobile), `gap-6` (desktop)

---

## Layout Patterns

### Dashboard Layout (`(dashboard)/layout.tsx`)
```
Desktop:
┌──────────┬──────────────────────────────────┐
│ Sidebar  │  Header (breadcrumb + search +   │
│ (fixed)  │  user menu + theme toggle)       │
│ 256px    ├──────────────────────────────────┤
│          │  Main Content Area               │
│          │  (max-w-7xl, centered)           │
│          │                                  │
└──────────┴──────────────────────────────────┘

Mobile:
┌──────────────────────────────────┐
│ Header (hamburger + logo + user) │
├──────────────────────────────────┤
│ Main Content Area                │
│ (full width, px-4)              │
├──────────────────────────────────┤
│ Bottom nav (5 items max)         │
└──────────────────────────────────┘
```

- **Sidebar**: collapsible on tablet (`lg:` breakpoint), hidden on mobile
- **Bottom navigation on mobile**: Dashboard, Jobs, Referrals, Applications, Profile — 5 items max
- **Header**: always visible; contains global search, notifications bell, theme toggle, user avatar menu

### Page Structure
Every page follows this hierarchy:
1. **Page header** — title + subtitle + primary CTA (e.g., "Jobs" + "X new matches" + "Filter")
2. **Content area** — the main UI (list, grid, detail, form)
3. **Empty state** — never show a blank page; show illustration + explanation + CTA

---

## Component Patterns

### Job Card (`components/jobs/job-card.tsx`)
The most-viewed component in the app. Optimize for scanability.

```
┌─────────────────────────────────────────────┐
│ [Logo]  Job Title                    [Save] │
│         Company Name · Location             │
│                                             │
│  ₹12-18 LPA    3-5 yrs    Remote    [New]  │
│                                             │
│  React · Node.js · TypeScript    92% Match  │
│                                             │
│  🔥 2 warm referral paths available         │
└─────────────────────────────────────────────┘
```

**Design rules:**
- Company logo: top-left, 40x40px, rounded, with fallback initial avatar
- Job title: `text-base font-semibold`, clickable (entire card is a link)
- Salary: high visibility — users scan for this first; use `formatSalaryLPA()` utility
- Tags: max 3 skill chips visible, "+N more" overflow
- Match score badge: circular, color-coded (green >=80, amber >=60, red <60)
- Referral indicator: only show when paths exist; "Hot" referral paths get accent color
- Freshness badge: "New" (< 24h), "Recent" (< 7d), nothing for older
- Vertical card layout on mobile (35% higher retention than horizontal)
- Card click area: entire card is clickable; save/share buttons have `stopPropagation`
- **Minimum touch target**: 44x44px for all interactive elements (exceeds WCAG 2.5.8 minimum of 24x24px)

### Job Filters (`components/jobs/job-filters.tsx`)
**Desktop**: persistent sidebar (left, 280px width)
**Mobile**: bottom sheet overlay triggered by floating "Filter" FAB with active filter count badge

**Filter facets** (5-7 max visible):
1. **Search** — text input with 300ms debounce, autocomplete suggestions
2. **Location** — multi-select combobox (top 6 Indian cities + "Remote" + "Any")
3. **Salary range** — dual range slider in LPA (₹0 - ₹50+ LPA)
4. **Experience** — range slider (0-15+ years) with "Fresher" shortcut toggle
5. **Work mode** — toggle chips: Remote / Hybrid / On-site
6. **Skills** — multi-select with search (populated from user's profile by default)
7. **Source** — toggle chips: Naukri, LinkedIn, All (secondary, collapsed by default)

**Filter UX rules:**
- Show result count alongside each facet option (e.g., "Remote (42)")
- Real-time updates: <200ms perceived; use optimistic UI, no page refresh
- **Smart defaults**: pre-populate from user profile (location, salary range, experience)
- Active filters shown as removable chips above results (one-click removal)
- "Clear all" button when any filter is active
- Saved filter combinations: "Save as job alert" converts to push/email/WhatsApp notification
- "No results" state: show helpful suggestions + one-click filter broadening ("Remove Remote filter to see 23 more jobs")
- Filter state persisted in URL query params (shareable, back-button friendly)

### Salary Display (`components/jobs/salary-display.tsx`)
```
₹12-18 LPA
Est. in-hand: ₹84K-1.26L/month (Bangalore)
[Expand] → Full CTC breakup
```
- Always display in LPA format
- Show estimated monthly in-hand inline (computed from CTC calculator)
- Expandable CTC breakup on click (base, HRA, PF, gratuity, tax)
- Use Indian numbering: ₹1.05L, not ₹105,000

### Match Score Badge (`components/jobs/match-score.tsx`)
- Circular progress indicator with percentage
- Color tiers: Green (80-100), Amber (60-79), Red (<60)
- Hover/tap tooltip: "Match: Skills 90%, Experience 85%, Location 75%"
- Link to detailed breakdown on job detail page

### Warmth Score Badge (`components/referrals/warmth-score-badge.tsx`)
- Circular badge: Hot (green, >=70), Warm (amber, >=40), Cool (grey, <40)
- Hover/tap shows factor breakdown (alumni match, department, tenure, etc.)
- Smaller variant for inline use on job cards

---

## Page-Specific UX

### Job Listings Page (`/jobs`)
**Layout**: filter sidebar (desktop) or FAB filter (mobile) + job card grid

**Desktop grid**: 1-2 columns depending on screen width
**Mobile**: single column, full-width cards

**Sorting**: "Recommended" (default, AI-ranked) | "Newest" | "Salary (High→Low)" | "Match Score"

**Infinite scroll vs pagination**: use cursor-based pagination with TanStack Query's `useInfiniteQuery` for seamless scrolling on mobile; show "Load more" button as fallback (accessibility).

**Empty states**:
- No jobs matching filters: "No jobs match these filters. Try [broadening location] or [removing experience filter]." with one-click actions
- No jobs at all (fresh user): "Upload your resume to get personalized job matches" + upload CTA

### Job Detail Page (`/jobs/[id]`)
```
┌─────────────────────────────────────────────┐
│ [Back] Job Title                            │
│ Company Name · Location · Remote            │
│ ₹12-18 LPA | Est. in-hand: ₹84K/mo         │
│                                             │
│ [Apply on Naukri] [Save] [Share via WA]     │
├─────────────────────────────────────────────┤
│ Description tab | Requirements | Company     │
├─────────────────────────────────────────────┤
│ Full job description text...                │
│                                             │
├─────────────────────────────────────────────┤
│ Your Match: 92%                             │
│ ✓ Skills match    ✓ Experience fit          │
│ △ Missing: Kubernetes, AWS                   │
├─────────────────────────────────────────────┤
│ ATS Score: 74/100                           │
│ "Fix these 3 things to reach 90+"           │
│ 1. Add "Kubernetes" to skills section       │
│ 2. Quantify impact in experience #2         │
│ 3. Add project showcasing cloud experience  │
├─────────────────────────────────────────────┤
│ Referral Paths (compact panel)              │
│ 🔥 Amit K. — Senior Engineer — Hot (82)    │
│ 🟡 Priya S. — via Rahul M. — Warm (55)    │
│ [See all 5 paths →]                         │
├─────────────────────────────────────────────┤
│ CTC Breakup Calculator                      │
│ [City: Bangalore ▼] [Regime: New ▼]        │
│ Base: ₹6L | HRA: ₹3L | PF: ₹21.6K | ...  │
└─────────────────────────────────────────────┘
```

**Key UX decisions:**
- "Apply" links to original source (Naukri/LinkedIn) — we don't auto-apply
- Share via WhatsApp is a primary CTA (`https://api.whatsapp.com/send?text=<encoded>`)
- Referral panel compact view: top 2-3 paths + "See all" link
- ATS score is actionable: each suggestion is specific and implementable
- Sticky header on scroll: job title + primary CTAs remain visible

### Dashboard Page (`/dashboard`)
The user's home base. Bento box layout.

**Cards (in priority order):**
1. **Action items** — "You have 3 follow-ups due today" / "2 new high-match jobs"
2. **Top matched jobs** — 3-5 cards, horizontally scrollable on mobile
3. **Referral pipeline** — mini Kanban summary (counts per stage)
4. **Application stats** — active applications, response rate, stage distribution
5. **Profile completeness** — progress bar + "Complete your profile to improve matches"

**Design rules:**
- "Next Best Action" prominent at top — e.g., "Follow up with Amit K. at Google (7 days overdue)"
- All cards link to their full page
- Stats are contextual: "12 active applications (+3 this week)"
- Greeting: "Good morning, {first_name}" with time-of-day awareness (IST)

### Referral Pipeline (`/referrals`)
**Kanban board**: Identified → Drafted → Sent → Responded → Referred → Interview → Hired

**WCAG 2.2 compliance (2.5.7 Dragging Movements)**: drag-and-drop must have a keyboard/button alternative — add "Move to →" dropdown on each card.

**Card design**: Contact name, company, warmth badge, days in stage, next action due

### Profile Page (`/profile`)
**Progressive disclosure**: don't overwhelm with all fields at once
- Step 1: Name, email, location, experience level, fresher toggle
- Step 2: Skills (tag input with autocomplete)
- Step 3: Resume upload (drag-and-drop zone with PDF/DOCX validation)
- Step 4: Preferences (desired roles, salary range, remote preference, company types)

**Profile completeness meter**: show what's missing and why it matters ("Add skills to improve match accuracy by ~20%")

---

## Loading & Performance

### Skeleton Screens
- Use shadcn/ui `Skeleton` component or `react-loading-skeleton`
- Mirror exact layout of real content (same heights, widths, positions)
- Pulse animation (fading opacity) by default
- Respect `prefers-reduced-motion` — disable animation if set
- Users perceive skeleton-loaded content as loading 20-50% faster than spinners

### Next.js 15 App Router Patterns
- `loading.tsx` in each route directory — auto-wraps `page.tsx` in `<Suspense>`
- Nested `<Suspense>` boundaries for independent data sections (e.g., job detail loads before referral panel)
- Keep fallbacks lightweight — they must render instantly
- Use streaming for long data fetches (AI-generated content, match scores)

### TanStack Query Patterns
- `staleTime: 5 * 60 * 1000` for job listings (5 minutes — jobs don't change every second)
- `placeholderData` — show stale content while refetching (no flash to skeleton)
- Optimistic updates for status changes (save job, update pipeline stage)
- `useInfiniteQuery` for paginated lists
- Prefetch on hover: `queryClient.prefetchQuery` for job detail pages

### Performance Targets
| Metric | Target | How |
|--------|--------|-----|
| LCP | < 2.5s | Skeleton screens, streaming SSR |
| FID | < 100ms | Minimal client JS, code splitting |
| CLS | < 0.1 | Skeleton dimensions match real content |
| Initial load | < 200KB | Tree shaking, lazy loading, image optimization |
| Filter update | < 200ms | Optimistic UI, URL state, no page refresh |
| Page transition | < 300ms | Next.js prefetching via `next/link` |

---

## Accessibility (WCAG 2.2 AA)

### Critical Requirements
| Criterion | What to Do |
|-----------|------------|
| **2.4.11 Focus Not Obscured** | Sidebar/header must not cover focused elements; test with tab navigation |
| **2.4.13 Focus Appearance** | Visible focus ring on all interactive elements — `ring-2 ring-ring ring-offset-2` |
| **2.5.7 Dragging Movements** | Kanban boards must have keyboard-operable "Move to" dropdown alternatives |
| **2.5.8 Target Size** | All clickable targets at least 24x24 CSS px; prefer 44x44 for touch (job cards, filter chips, buttons) |
| **3.3.7 Redundant Entry** | Never re-ask info already in the user's profile (auto-fill from profile when applying) |
| **3.3.8 Accessible Authentication** | Support paste in password fields; no CAPTCHAs without alternatives |

### Implementation Checklist
- [ ] All images have descriptive `alt` text (company logos, illustrations)
- [ ] Form inputs have associated `<label>` elements (not just placeholder text)
- [ ] Color is never the only indicator — always pair with text/icon (match score badge shows number + color)
- [ ] Contrast ratios tested in both light and dark mode (4.5:1 for text, 3:1 for large text and UI components)
- [ ] Keyboard navigation works for all interactive elements (tab order, arrow keys in lists)
- [ ] Screen reader announcements for dynamic content (toast notifications, filter count updates, loading states)
- [ ] `aria-live="polite"` on filter result count ("42 jobs match your filters")
- [ ] Skip navigation link ("Skip to main content") in layout
- [ ] Reduced motion: respect `prefers-reduced-motion` for all animations

---

## Mobile-Specific Patterns

### Touch Targets
- Minimum 44x44px for all interactive elements
- 8px minimum spacing between adjacent touch targets
- Swipe gestures as enhancement only — always provide tap alternative

### Navigation
- Bottom tab bar (5 items max): Dashboard, Jobs, Referrals, Applications, Profile
- Hamburger menu for secondary items (Settings, Help, Community)
- Pull-to-refresh on list pages
- Swipe-to-dismiss for cards/notifications (with undo toast)

### Inputs
- Use native mobile inputs where possible (`type="tel"` for phone, `type="email"`)
- Auto-capitalize off for email/username fields
- Numeric keyboard for salary and experience inputs (`inputMode="numeric"`)
- Combobox (searchable select) instead of long dropdowns for city selection

### Offline / Low Bandwidth
- Progressive Web App (PWA) with service worker caching for:
  - Previously viewed job listings
  - User's saved jobs and applications
  - Profile data for offline viewing
- Lazy-load images below the fold
- Compress aggressively: WebP/AVIF for images
- Show cached data with "Last updated X minutes ago" indicator when offline

---

## India-Specific UX

### Salary
- Always LPA (Lakhs Per Annum) — never monthly unless showing in-hand estimate
- Indian number formatting: ₹1,00,000 (not ₹100,000)
- CTC breakup on every salary display (Indian users expect this)
- New vs Old tax regime toggle on CTC calculator

### Language & Tone
- Professional but approachable — avoid overly casual Western SaaS tone
- "Fresher" is a standard term (not "entry-level" or "0 years")
- "Notice period" is a standard field (not "availability")
- City names: "Bangalore" (standard industry usage), "Mumbai", "Delhi NCR", "Hyderabad", "Pune", "Chennai"

### WhatsApp Integration
- Share job via WhatsApp as primary share action (90-98% open rate vs 20-25% email)
- Use `https://api.whatsapp.com/send?text=<encoded_message>` for pre-filled share
- WhatsApp share button on: job cards, job detail, referral message composer
- Future: WhatsApp Business API for job alerts and follow-up reminders

### Fresher-Specific UX
- "Fresher" toggle prominently placed in filters (not hidden behind "0 years experience")
- Fresher badge on job cards that accept 0-experience candidates
- Onboarding flow for freshers skips work experience, focuses on projects/internships/certifications
- Alumni network paths prioritized in referral discovery (freshers lack professional connections)
- Resume templates optimized for campus placements

---

## Error & Empty States

### Error States
- Use `error.tsx` boundaries for page-level errors
- Toast notifications (shadcn/ui Sonner) for action feedback
- Error messages are specific and actionable: "Resume upload failed — file must be PDF or DOCX under 10MB" (not "Something went wrong")
- Network errors: "You appear to be offline. Showing cached data." with retry button

### Empty States
Every empty state has three elements:
1. **Illustration** — simple, on-brand (not generic clip art)
2. **Explanation** — what this section is and why it's empty
3. **CTA** — the one action to get started

**Examples:**
- No saved jobs: "Jobs you save will appear here. Browse jobs to find your next opportunity." → [Browse Jobs]
- No connections imported: "Import your LinkedIn connections to discover referral paths." → [Import CSV]
- No applications: "Start tracking your job applications in one place." → [Browse Jobs]

---

## Notifications & Feedback

### Toast Notifications (Sonner)
- Success: green accent, auto-dismiss 3s, bottom-right (desktop) / bottom-center (mobile)
- Error: red accent, persists until dismissed, includes retry action
- Info: neutral, auto-dismiss 5s
- Never stack more than 3 toasts

### In-App Notifications
- Bell icon in header with unread count badge
- Notification types: follow-up reminders, new matches above threshold, referral responses, application status changes
- Mark as read on click; "Mark all read" action
- Push notifications (future): via PWA service worker

---

## Animation & Motion

### Principles
- Purposeful: animations communicate state changes, not decoration
- Fast: 150-300ms for micro-interactions, 300-500ms for page transitions
- Respect preferences: `prefers-reduced-motion` disables all non-essential animation

### Specific Animations
- **Page transitions**: subtle fade (200ms) via Next.js App Router
- **Card hover**: slight elevation (`shadow-md` → `shadow-lg`, 150ms)
- **Filter updates**: result count animates (number ticker)
- **Pipeline drag**: ghost card follows cursor, drop zone highlights
- **Score badges**: count-up animation on first view (from 0 to final value)
- **Skeleton pulse**: `animate-pulse` (2s cycle, ease-in-out)
- **Toast enter/exit**: slide up + fade in / slide down + fade out (200ms)

---

## Search UX

### Global Search (Header)
- Command palette style (`Ctrl+K` / `Cmd+K` to open)
- Searches across: jobs, companies, saved items, connections
- Categorized results with icons
- Recent searches section
- Debounced input (300ms)
- Keyboard navigation (arrow keys + Enter)

### Job Search (Listing Page)
- Autocomplete with skill/title/company suggestions
- Natural language support (future): "remote React jobs in Bangalore above 20 LPA"
- Search state synced to URL (shareable, back-button friendly)
- Clear visual distinction between search (free text) and filters (structured)

---

## Form Patterns

### General Rules
- Use React Hook Form + Zod for all forms
- Inline validation (on blur, not on change — avoid distracting users mid-input)
- Error messages below the field, in red, with specific guidance
- Submit button disabled until form is valid (but show why on hover)
- Auto-save drafts for long forms (referral message editor, profile)

### File Upload (Resume)
- Drag-and-drop zone with click fallback
- Accepted: PDF, DOCX only; max 10MB
- Show progress bar during upload
- Preview: file name + size + type icon
- Parse result: show extracted skills/experience for user confirmation
- "Replace resume" option (not just "Upload" — acknowledge existing file)

---

## Data Visualization

### Match Score
- Circular progress (donut chart) with percentage center
- Color: green (80-100), amber (60-79), red (<60)
- Tooltip/expandable: breakdown by category (skills, experience, location, salary)

### Warmth Score
- Same circular badge pattern, smaller variant
- Tiers: Hot (green, >=70), Warm (amber, >=40), Cool (grey, <40)

### Pipeline/Funnel
- Horizontal bar chart for application funnel (Saved → Applied → Interview → Offer)
- Shows drop-off at each stage
- Clickable to filter applications by stage

### CTC Breakup
- Stacked bar or donut chart showing component percentages
- Hover shows exact amounts
- Monthly vs annual toggle

---

## Responsive Breakpoints

| Breakpoint | Width | Layout |
|------------|-------|--------|
| `sm` | 640px+ | Single column, larger touch targets |
| `md` | 768px+ | Two-column job grid, inline filters |
| `lg` | 1024px+ | Sidebar visible, three-column where appropriate |
| `xl` | 1280px+ | Full dashboard layout, wider content area |
| `2xl` | 1536px+ | Max-width container, comfortable reading width |

**Mobile (< 640px)**: single column, bottom nav, FAB for actions, bottom sheet for filters
**Tablet (768-1024px)**: collapsible sidebar, 2-column grid
**Desktop (1024px+)**: persistent sidebar, multi-column layouts
