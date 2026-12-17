# Release checks

Use checks that exercise real behavior. A compile or a mocked provider response does not prove a live membership integration.

Apply the checks relevant to the delivered milestone. Do not expand a small preview into a complete paid platform merely to satisfy this list; report excluded and unverified flows explicitly.

## Member journey

1. Enter a clearly labelled preview, or authenticate through the configured real login.
2. Find a course using search and a category filter; open a specific lesson.
3. Save a private note, complete a lesson and bookmark the course. Reload and verify the saved state; reopen and edit it.
4. Save interest in a session. Export its calendar entry and verify start/end times, timezone handling and escaping. Missing links have truthful unavailable states.
5. Submit and edit a challenge reflection. Distinguish browser-local state from a persisted live submission.
6. Build a prompt from real context, copy/export it, save it, reopen it and delete it.
7. Change a profile name; verify only the allowed profile field changed.
8. Use the actual provider subscription-management path when configured. Verify actual cancellation and resulting access according to the agreed policy.

## Operations and access

- Create a draft lesson/session, verify member exclusion, publish and verify member visibility.
- Test unauthenticated, member, editor and administrator permissions independently, including direct API/table requests.
- Attempt cross-user reads/writes of notes, prompts, progress and reflections. They must be rejected.
- Attempt role/membership escalation through a profile update or browser state. It must be rejected.
- Expired, canceled and payment-failed accounts follow the explicit access policy. Administrative access cannot be obtained from a preview role switch.

## Failure and adversarial checks

- Rapidly save two different bookmarks, RSVPs, notes and prompts under delayed network responses. Both intended changes survive.
- Save from two tabs. Verify the chosen conflict policy instead of silently losing a change.
- Test unavailable storage, corrupt preview data, network failure, expired authentication and failed sign-out. No false success messages.
- Rejected URL schemes cannot create unsafe links. Missing content has a useful empty state.
- Unconfigured live connections remain unavailable; the UI never replaces live data with samples without the user's explicit preview choice.
- Test webhook forgery, duplicate delivery, mismatched product/merchant, identity mapping failure, out-of-order events and replay after revocation.
- Verify mail through a real authorized test recipient before saying email is connected. Do not email real members merely to test.

## Review lenses

| Review | Question |
| --- | --- |
| Member | Can I understand the next step, save my work and manage my membership without asking someone? |
| Senior engineer | Are identity, role, access, save/retry behavior and secrets handled correctly? |
| Devil's advocate | What happens when data is missing, a draft is stale, a control is pressed rapidly or a provider sends an old event? |

Inspect desktop and mobile views, keyboard navigation, long text and reduced motion. Fix specific findings and repeat affected checks. Avoid claiming all tests pass when only a subset ran.

## Delivery evidence

Provide repository/branch or review link, startup instructions, the tested build and a short readiness record. Clearly distinguish local verification, a sandbox connection test and an actual production service check. List external dependencies that remain. The presence of code, a passing signature test or a deployment URL alone does not prove checkout, email or paid member access works.
