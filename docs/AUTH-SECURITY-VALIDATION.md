# Validation record — 2026-12-01

The authentication checks below used integration `9609139`. The UI refresh includes the December 1 integration update `34c5b75`, which contains main `966023e`.
Working branch: `codex/auth-security` in the separate `work/smart-home-security` clone.

## Changes

- Email challenge model/service and security controllers: login 2FA, password recovery, enable/disable confirmation, expiry, five-attempt limit, atomic single consumption and account-version revocation.
- MongoDB-backed account request budgets alongside the existing IP limiter.
- Server inactivity enforcement and browser activity reporting, with cross-tab timestamp sharing.
- Configurable secure session cookies, SMTP password alias and required STARTTLS outside port 465.
- Sign-in challenge handling, recovery/verification screen, additional Security settings and responsive form styles.
- Activity logs no longer invent IP/browser metadata when none was recorded.
- Chart dependencies placed in a separate build chunk. Main bundle still exceeds the 500 KB advisory; no measured load-time improvement is claimed.

## Executed checks

- Backend full suite on MongoDB 8 single-node replica set: **505 passed, 28 files**.
- Additional cookie/idle configuration tests: **2 passed** (run separately after the full suite).
- Frontend full suite: **425 passed**.
- Frontend ESLint: passed.
- Frontend production build: passed. Main JS about 739 KB and chart chunk about 184 KB before gzip.
- `git diff --check`: passed.

The first integration run used standalone MongoDB and failed 14 transaction-dependent cases. Those failures disappeared on the replica set; transaction logic was not weakened to accommodate the wrong test environment. Earlier restricted-process networking failures are not counted as application test failures.

## Limits and operational state

- Email tests use mocked SMTP. Actual mailbox delivery and deployment HTTPS/proxy settings still need a smoke test with configured credentials.
- Desktop Edge rendered the refreshed overview at 320, 390, 768 and 1440 CSS pixels with local test responses. Both empty and populated device lists were exercised. The mobile add-device dialog opened, and the inspected pages fit their viewports without horizontal scrolling. Login, registration, password recovery and Security settings also rendered. Physical devices, real email delivery and live IoT data were outside this UI check.
- No real IoT actuator commands, live-user changes, GitHub push, merge or deployment were performed.
- The new clone contains local uncommitted changes; original work directories were not edited.
- Local Docker container `smart-home-security-rs` provides the disposable test database on localhost:27017. The earlier standalone test container `smart-home-security-test` is stopped.
- See AUTH-SECURITY-DEPLOYMENT.md for environment variables, replica-set requirements and rollout constraints. Mobile clients need to handle HTTP 202 2FA and activity reporting before enabling mandatory 2FA across web/mobile users.
