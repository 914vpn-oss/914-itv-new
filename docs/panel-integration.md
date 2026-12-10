# Three-panel control integration

The `/panels` page is an owner-only starting point. It opens the three existing panels and searches saved reminder customers; it does not yet sync remote accounts or perform remote mutations.

## Server configuration

Set `PANEL_OWNER_USER_ID` to the owner's Supabase Auth UUID, or `PANEL_OWNER_EMAIL` to their verified Supabase email address. The explicit UUID takes precedence. An email match requires email_confirmed_at from Supabase auth.getUser, never user-editable metadata. If neither explicit setting exists, BESTPANEL_OWNER_USER_ID is a legacy fallback. Access fails closed without a match. Public signup is not authorization to access this page.

Server-only credentials: `REDTEAM_API_KEY`, `KYTV_API_KEY`, `BESTPANEL_API_TOKEN`. Never use a `NEXT_PUBLIC_` prefix for these credentials, send them to the browser, commit them, or paste them into chat. Replace the KYTV key shown in the setup screenshot before use. Existing BestPanel preview variable `BESTPANEL_API_TOKEN2` is not consumed; configure the canonical variable explicitly after checking its intended token and permissions.

The status endpoint reports whether a key is saved, not whether it works. The owner can explicitly run a read-only RedTeam customer-list test. It uses HTTPS and an X-API-Key header, refuses redirects, times out after 20 seconds, and returns no customer records or upstream error messages. A successful test is shown only for the current page session; customer import and mutations remain unimplemented.

## Required before live integration

1. RedTeam's endpoint is confirmed as `https://redteam.nexus/reseller_api.php`. Obtain sanitized `list_users`/`list_packages` response examples. Actions documented in the supplied screenshot include `list_users`, `create_user`, `extend_user`, `suspend_user`, and `unsuspend_user`. Do not infer parameter or date schemas beyond those documented.
2. Obtain KYTV reseller API documentation, including its endpoint, authentication, expiry timezone, pagination, and renewal/package semantics. An XUI version or key field alone does not establish these details.
3. Obtain BestPanel API documentation or inspect its official WHMCS module to establish endpoints, scopes, response formats, pagination, and write semantics.
4. Confirm which service maps to each panel. Match by stable remote IDs scoped to panel and owner; never join by username alone.
5. Add owner-scoped database tables for remote accounts and links to existing reminder customers. Preserve notes/email and require explicit customer matching. Do not send reminders until an email address and verified expiry are linked.
6. Implement server-only provider adapters with timeouts, pagination, bounded retries on reads, secret redaction, validation and verified date conversion. Do not log request URLs containing API keys or return remote passwords.
7. Verify reads first. Add separately authorized write actions, server-side audit records, confirmation of renewal price/package, and protection against duplicate renewals. Do not automatically retry a write whose outcome is unknown.

## Validation

Run TypeScript and Next production build. Verify unsigned requests receive 401 and signed non-owner requests receive 403. Live integration and owner sign-in cannot be verified without runtime credentials. Do not describe the panels as connected until authenticated reads succeed.

## Confirmed service mapping

| Service | Panel | Existing label accepted |
| --- | --- | --- |
| Darkside6lueTv | RedTeam | Darkside 6lue tv |
| Dragonfly 6lue tv | KYTV | — |
| Toothless tv2 | BestPanel | Toothless tv |

Service aliases are display/filter matches only; existing customer rows are not rewritten. RedTeam matching suggestions require the RedTeam service plus an exact case-sensitive username match. Multiple matches require manual review. No account links or expiration changes are saved by suggestions.

## Reviewed reminder date update

Yonkers uses America/New_York via Intl.DateTimeFormat; EST/EDT changes are automatic, not a fixed offset. Based on the observed five-hour winter difference, timezone-free RedTeam API timestamps are treated as UTC for a proposed local date. The original text stays visible and the owner must review/edit and confirm the date before saving. Unknown date shapes produce no proposal.

For a unique exact service/username match, the owner-only reminder-date endpoint updates only expiration_date using the owner session and existing RLS. It rechecks unique matching and uses the previous date, username and service as optimistic concurrency guards. Notes, email and panel accounts are unchanged. There is no automatic ongoing sync or durable remote-ID link yet. This action sends no mail immediately, but changes future reminder eligibility.

## BestPanel Toothless account list

Recovered the original deployed BestPanel adapter from commit 41bb2c2f45d37c8f64e38d329d4aa32202f5d295. The owner-only /api/panels/bestpanel endpoint reads https://bestpanel.xyz/api/v1/reseller/lines with a Bearer token, 50 rows per page, 20-second total timeout, redirect refusal, consistent total/page metadata and a 100-page cap. Duplicate IDs or incomplete pagination fail closed. Only ID, username, expiration, unlimited and notes are returned. No passwords or connection URLs are exposed.

BESTPANEL_API_TOKEN2 remains a fallback for the existing Preview token; BESTPANEL_API_TOKEN takes precedence. BestPanel dates must include an explicit timezone to get a New York proposal. Unlimited accounts are never offered a date update. Reviewed date updates require a unique exact Toothless username/service match, and use the same owner check and concurrency guard as RedTeam. No automatic sync or panel writes yet.


## BestPanel automatic expiration sync
Production cron GET /api/panels/bestpanel-sync runs daily at 11:00 UTC (6 AM EST / 7 AM EDT), before the existing reminder cron at 13:00 UTC. Requires CRON_SECRET, production Supabase service role, and BESTPANEL_API_TOKEN. PANEL_OWNER_EMAIL/ID must be set in production for owner controls. Sync now uses owner authentication and RLS.

Only exact unique BestPanel service/username matches update expiration_date. Provider and customer duplicates, unlimited accounts, invalid timestamps and unmatched accounts are skipped. A complete validated provider listing is required before any writes. Concurrent edits are protected by previous-date, username and service predicates. No accounts are created, renewed or deleted; notes, contacts, usernames and passwords are preserved. Sync affects future reminder eligibility without sending mail itself.

Cron accepts ?dryRun=true for authenticated read-only checks. Counts and run timestamp appear in function logs and manual sync results; no account secrets are logged. A repeated successful run is idempotent. Provider failures return 503; Vercel does not automatically retry missed cron runs, so use Sync now for recovery.

Provider API documentation verified 2026-12-03 at https://bestpanel.xyz/api-docs: list lines returns reseller_notes (not notes). Adapter projects this to notes for display and search, retaining the existing note text. Names in notes are never used for automatic matching.

## RedTeam automatic expiration sync
Production cron GET /api/panels/redteam-sync runs daily at 12:00 UTC (7 AM EST / 8 AM EDT) before the reminder job. Uses existing REDTEAM_API_KEY, CRON_SECRET and Supabase configuration. Owner-authorized Sync RedTeam now uses RLS. Matches exact unique Darkside service/username only; duplicates, missing/invalid dates and unmatched accounts skip. Preserves all fields except expiration_date; no provider account mutations or emails. Date semantics use the UTC interpretation verified against owner panel screenshots, converted to America/New_York with DST. Logs counts without credentials; supports authenticated ?dryRun=true.

RedTeam account notes are projected from reseller_notes or notes (nonempty strings only, capped at 10,000 characters), displayed as plain text and searchable in the live list. Notes do not override customer names or link accounts automatically; expiration sync continues using exact unique service/username matches.

## Scrooge TV

The owner confirmed https://accesshsh.online:8443 as the Scrooge reseller panel. Scrooge is the fourth dashboard card, customer service option, and saved-customer filter. The Scrooge and Scrooge TV labels map to this panel without rewriting existing records. Customer details and reminders can be managed manually. No Scrooge provider adapter, live account import, API credential, or automatic expiration sync is configured. Obtain provider API documentation and verify authenticated reads before adding sync; the panel link alone does not establish API compatibility.
