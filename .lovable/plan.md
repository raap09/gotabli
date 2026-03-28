

## Problem Analysis

Tratoria Pereira has the following state in the database:
- Restaurant status: `approved`
- Two onboarding sessions: one `in_progress`, one `skipped`
- No `establishment_config` record at all

The welcome screen and resume banner never appear because of **two compounding bugs**:

1. **localStorage caching bypasses DB checks**: When "Configurar manualmente" is clicked, `markOnboardingComplete()` sets `onboarding_completed_${id} = true` in localStorage. On next login, the guard reads this flag and immediately sets `isOnboarded = true` without ever checking the database. The welcome screen is permanently skipped.

2. **Banner treats "skipped" as fully done**: The `OnboardingResumeBanner` checks for sessions with status `completed` or `skipped`. Finding the "skipped" session, it sets `bannerState = "hidden"`. But "skipped" means "chose manual mode" — the banner should still appear offering to start/resume the assistant.

**Result**: The user gets dumped into the dashboard with no guidance and half-configured settings.

---

## Plan

### 1. Fix `useOnboardingGuard.ts` — Remove localStorage caching

- Remove `markOnboardingComplete` function entirely (it's the root cause of stale state)
- Remove all `localStorage.getItem(getFlag(...))` checks
- Always query the database for the actual session status
- Consider `isOnboarded = true` ONLY when a session with status `completed` exists (not `skipped`)
- `skipped` sessions mean "manual mode chosen" — the guard should let the user through to the dashboard, but NOT consider them fully onboarded

New guard logic:
```text
DB has "completed" session → isOnboarded = true, let through
DB has "skipped" session (no completed) → isOnboarded = false, but manualMode = true → let through
DB has only "in_progress" or nothing → isOnboarded = false, manualMode = false → show WelcomeScreen
```

### 2. Fix `OnboardingGuard.tsx` — Derive manual mode from DB, not localStorage

- Remove `localStorage.getItem('onboarding_manual_mode_...')` check
- Add `isManualMode` to the return value of `useOnboardingGuard` (true when skipped session exists but no completed session)
- `handleSkip` should only insert the skipped session and navigate — no `markOnboardingComplete`, no localStorage flags
- `handleAssistantStart` remains the same (sets sessionStorage flag, navigates to `/admin/onboarding`)

### 3. Fix `OnboardingResumeBanner.tsx` — Show banner when not fully completed

- Change the "hidden" condition to ONLY hide when a `completed` session exists
- If an `in_progress` session exists → show "Retomar assistente"
- If only `skipped` (or no sessions) → show "Iniciar assistente"
- Keep sessionStorage-based dismissal (resets on new browser session)

### 4. Clean up `OnboardingPage.tsx` and `OnboardingRoute.tsx`

- Remove all `localStorage.removeItem` calls for `onboarding_manual_mode_*` and `onboarding_completed_*`
- On completion, the guard will naturally detect the `completed` session from DB
- The "Configurar manualmente" link on the onboarding page should just navigate to `/admin` (the guard will detect the in_progress session and let through since it's not blocking — only "no session at all" blocks)

### 5. Update `useOnboardingGuard` return shape

Return `{ isLoading, isApproved, isOnboarded, isManualMode, user, restaurant }` where:
- `isOnboarded` = has `completed` session
- `isManualMode` = has `skipped` session (but no `completed`)

Guard renders:
- `!isOnboarded && !isManualMode` → WelcomeScreen
- `!isOnboarded && isManualMode` → children (dashboard) + banner will show
- `isOnboarded` → children (dashboard), banner hidden

---

### Files to modify
- `src/hooks/useOnboardingGuard.ts` — remove localStorage caching, add `isManualMode`, remove `markOnboardingComplete`
- `src/components/OnboardingGuard.tsx` — use `isManualMode` from hook, simplify skip handler
- `src/components/OnboardingResumeBanner.tsx` — only hide on `completed`, not `skipped`
- `src/pages/OnboardingPage.tsx` — remove localStorage cleanup, use DB state
- `src/components/OnboardingRoute.tsx` — minor cleanup of completion check

