# Clinic Bill Review

A responsive React + TypeScript review interface for an AI billing assistant at **Sabarmati Family Clinic, Ahmedabad**, built against `src/mock-api.ts`.

## Screens

1. **Today's bills** (`src/screens/BillsScreen.tsx`)
   - Summary counts (pending, needs attention, approved, rejected, pending total) and status/risk filters.
   - Highlights risky bills (`possible_duplicate`, `low_confidence`, `high_amount`, `suggested_rule_used`, `missing_info`) with AI confidence and plain-language notes.
   - Per-bill actions: **Approve**, **Edit** lines and discount (`src/components/EditBillDialog.tsx`), and **Reject** with a required reason (`src/components/RejectBillDialog.tsx`).
   - Multi-select **Approve selected** with a confirmation dialog (`src/components/BulkApproveDialog.tsx`) that warns if any selected bills have AI risk flags.

2. **What the AI has learned** (`src/screens/RulesScreen.tsx`)
   - Lists learned billing rules with confidence, correction history (`learnedFrom`), application counts, and example past bill IDs.
   - Supports **Confirm rule** and **Remove** (with confirmation).

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

### Mock API Modes

Append `?mock=` query parameters to test edge cases:
- `?mock=empty` — no bills to review today
- `?mock=load-error` — initial list load fails; retry succeeds
- `?mock=slow` — 3–5s network delay per call
- `?mock=review` — displays the reviewer counter (`0 sent twice`)

## Data, Saving & Resilience

- **Stale-response protection (`src/state/useLoad.ts`):** Tracks a request-counter ref (`latest`) so outdated responses (including React StrictMode double-loads and fast retries) are ignored.
- **Duplicate-save prevention (`src/state/useSaves.ts`):** Stores an `inFlight` `Set` in a `useRef` keyed by item ID (shared across approve, edit, reject, confirm, remove, and bulk approve) so rapid double-clicks in the same tick are blocked before React re-renders.
- **Partial-failure retries (`useSaves.runBulk` / `retryAll`):** Bulk approval locks all selected IDs upfront, patches succeeded bills immediately, and stores per-ID retry closures so **Try again** / **Retry failed saves** retries only the items that failed.
- **Gujarati i18n readiness (`src/locales/en.json`, `src/format.ts`):** All UI text, error messages, and ARIA labels are externalized via `react-i18next`, and currency/dates/percentages use `Intl` formatters.

## With More Time

- Add patient search and risk-first sorting on Today's bills.
- Cache tab state so switching between Today's bills and Learned rules does not re-fetch.
- Link applied rule IDs on a bill directly to that rule on the Learned rules screen.
- Add Vitest + React Testing Library tests for `useSaves` concurrency and partial bulk failures.

## AI Tools Used

- **Claude:** Initial project scaffold (`useLoad`, `useSaves`, i18n setup).
- **Antigravity (Gemini):** Implemented both screens, modal dialogs, bulk/retry handling, responsive styles, and automated browser verification.
- **One mistake caught:** The initial `BillsScreen.tsx` scaffold checked `data.filter(b => b.status === "pending").length === 0 && data.length === 0` for the empty state, which missed the "all bills reviewed" case; caught during implementation and split into separate checks.
