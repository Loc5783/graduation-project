# Authentication and security deployment

This branch extends integration commit 9609139 (2026-12-01). It uses the existing Express/Mongoose session architecture. No JWT is needed: the browser receives an HttpOnly session cookie and MongoDB stores sessions and revocation metadata.

## Configuration

- `MONGODB_URI`: private MongoDB replica-set connection URI (or Atlas). Existing incident-resolution flows use multi-document transactions and do not work correctly on standalone MongoDB. The application creates indexes at startup; the database user needs the corresponding permissions.
- `SESSION_SECRET`: random secret of at least 32 characters in production. Generate and store it through your deployment secret manager.
- `EMAIL_CODE_SECRET`: optional separate random secret of at least 32 characters for security code HMACs; otherwise `SESSION_SECRET` is used. Rotation invalidates pending codes.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`: SMTP provider settings. `SMTP_APP_PASSWORD` is retained as a password alias. Port 465 uses implicit TLS; other ports require STARTTLS. Configure and verify the sender with your provider. Do not disable certificate verification.
- `EMAIL_VERIFICATION_REQUIRED=true`: require email proof for new registrations.
- `REQUIRE_EMAIL_2FA=true`: require a code for every login; existing sessions without second-factor proof must sign in again. With `false`, users may enable/disable it from Security after proving their password and email ownership.
- `SESSION_IDLE_MINUTES`: integer 5–120, default 30. Server enforcement does not depend on background polling. The browser reports actual pointer/keyboard/scroll activity and clears its signed-in state on inactivity.
- `ALLOWED_ORIGINS`: comma-separated exact frontend origins, including scheme and port. Configure `TRUST_PROXY` to match the actual reverse proxy topology.
- `SESSION_COOKIE_SAME_SITE=lax`: recommended for same-site deployment. If frontend and API must be cross-site, use `none` with HTTPS (`SESSION_COOKIE_SECURE=true`); browser third-party cookie restrictions can still interfere. Production always enables secure cookies.
- `PORT`, `HOST`: API listener. Bind appropriately behind your HTTPS reverse proxy.

The frontend uses relative `/api` URLs. Deploy frontend and `/api` behind the same public origin, or configure the hosting reverse proxy to forward `/api` to the backend. The Vite development proxy targets localhost:5000. No backend secret belongs in a Vite variable or browser bundle.

## Flows and failure behavior

Login with 2FA returns HTTP 202 and a random challenge identifier. Only a valid code creates an authenticated session. Codes expire in 10 minutes, permit at most five attempts, and can be consumed once even under concurrent submissions. Requests for new security codes share a 60-second per-user cooldown. Changing passwords/security increments the account version so old sessions and outstanding challenges no longer authorize access.

Recovery returns a neutral response for unknown, locked, or unavailable accounts. SMTP failure therefore may require retrying after the cooldown; delivery is not guaranteed by a successful recovery response. Resetting a password does not disable 2FA. Security changes require logging in again.

The IP limiter is process-local. A MongoDB account limiter additionally caps login/recovery requests at 15 per 15-minute window across instances. Use ingress/WAF rate limiting for shared IP protection when scaling. Fixed windows can permit a burst at a window boundary.

Existing sessions acquire an inactivity timestamp on their next request. For a strict cutover, invalidate existing sessions during a planned release. No existing user is automatically opted into optional 2FA. Confirm SMTP delivery before enabling mandatory 2FA, including for legacy accounts.

## Validation and rollout

1. `npm ci` in backend and frontend.
2. Configure a non-production MongoDB replica set and SMTP test provider; never point the test suite at a production database. Tests explicitly use localhost `smart_home_privacy_test` and `smart_home_security_test` and delete test records. For a local single-node replica set, start MongoDB with `--replSet rs0` and initialize `rs0` before running tests.
3. Run `npm test` in backend, then `npm test`, `npm run lint`, `npm run build` in frontend. Do not run two backend suites concurrently: existing tests share a database.
4. Smoke-test registration, code delivery, sign-in, optional/required 2FA, reset, logout/revocation and idle expiry over HTTPS using the intended domain/proxy.
5. Check owner/viewer/admin flows and device commands with a simulator before authorizing real physical actions.

New collections: `securitychallenges` (TTL) and `authattempts` (TTL). Added User fields have backward-compatible defaults. Rollback to code without 2FA would remove enforcement; do not roll back silently once users depend on it. Prefer a forward fix or a controlled maintenance window.

Automated SMTP tests mock delivery and do not prove inbox arrival. UI tests do not substitute for browser inspection on desktop/mobile. Record those limits in release approval.
