# Implementation contract

Adapt to the repository's existing stack. A greenfield Academy can use Next.js, TypeScript, React, Supabase and Resend; the existing Founder OS reference uses a different auth arrangement. Do not replace established authentication merely to match a starter preference. Check current provider documentation and pin the selected dependencies.

## Data responsibilities

| Entity | Important properties |
| --- | --- |
| Profile | Authenticated user ID, display name; protected role assignment stored separately or otherwise made non-user-editable. |
| Membership | Provider reference, authoritative status, per-user trial/access end, cancellation request and confirmed effective date. |
| Course | Topic, level, title, description, ordered lessons, draft/published state. |
| Lesson | Stable ID, title, written content, duration, optional verified video/resource URL. |
| Session | Kind, host, start timestamp, timezone, duration, optional meeting/replay URL and publication state. |
| Challenge | Practical goal, ordered steps, due date, publication state. |
| Learning state | User-owned progress, bookmarks, notes, saved prompts, session interest and challenge reflections. |
| Provider inbox | Verified event ID, processing outcome, timestamps and minimal necessary payload; protected from member access. |

Keep lesson identifiers globally unique if progress is keyed only by lesson ID. Alternatively key progress by both course and lesson. Validate text length, array bounds, enums, dates and URLs at the server boundary.

## Preview and live modes

- A labelled preview can use original sample content and versioned browser-local state. It must not simulate a real payment, email, published event or live user count.
- A live load requires server-verified identity and authorization. Failure must not fall through to preview data.
- A preview role switch changes only the demonstration UI. Server endpoints never trust it.
- On entry into a real authenticated session, clear or explicitly leave preview mode so a successful login does not strand a user in samples.
- Queue or merge rapid save operations correctly. Serializing requests alone does not prevent lost updates when each caller constructed an array from stale state. Handle concurrent tabs with a conflict/version policy where shared persistence is used.
- Only show “saved” or “signed out” after the relevant operation actually succeeds.

## Supabase boundaries

Use the available Supabase skill/documentation when implementing Supabase. Enable RLS for exposed tables and test it using actual restricted roles. Policies must cover ownership and membership authorization, not merely `authenticated` status. Protect drafts and private notes. Prevent direct role changes and membership writes by members. Never use user-editable metadata to grant a role.

Keep secret/service keys server-side. A browser publishable key is not a secret and does not replace RLS. Re-check live authorization on privileged endpoints. Protect profile updates from mass assignment, member data from cross-account access and writes from inappropriate cross-origin requests. Private storage objects need access controls; hiding a URL is not protection.

## Payment lifecycle

The intended launch payment provider is Digistore. Its hosted checkout owns card handling, subscription records and billing documents. The application stores references and access state, never card details.

Verify signatures using the provider's current official specification. Bind to the configured merchant/product and deduplicate events. Do not grant membership from buyer-supplied email or an unsigned “success” redirect. Resolve the event to an authenticated account using an approved verified mapping.

Distinguish a verified event inbox from a complete entitlement integration. If identity mapping, lifecycle rules or real provider credentials are absent, intake may be prepared, but access automation remains disabled and must be reported as pending.

Before enabling automation, test successful trial/renewal, duplicate delivery, out-of-order events, failed payment, cancellation, expiration and reactivation. Define an ordering/reconciliation policy so an old event cannot restore revoked access. A cancellation request, provider confirmation and access expiration are separate facts.

## Email and onboarding

Use the configured verified sender for transactional mail. Authentication links must come from the authentication provider and go to the approved application origin. Provision a verified paid/trial member only through the approved onboarding workflow. Never claim a welcome message was delivered because an unconnected adapter returned a mock success.

Resend is the proposed transactional provider. Supabase Auth email delivery can be configured through its SMTP integration when appropriate; do not invent a separate login-link scheme or put email API credentials in the client.

## Reproducibility

Commit lockfiles and migrations, document environment-variable names with empty/example values, and explain local preview versus live setup. Keep raw transcripts, `.env` files, production exports, member records and private reference code out of the public Academy repository. Prepare a concrete build before taking any separately authorized deployment action.
