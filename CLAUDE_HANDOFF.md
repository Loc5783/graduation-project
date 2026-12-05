e# Smart Home Privacy Dashboard — Handover for Claude

Updated: 2026-12-01

## Open this project

**Project folder:** `D:\smart-home-privacy-dashboard`

Open that existing folder in Claude Desktop/Claude Code (or whichever Claude coding interface is installed). Work in this folder directly; do not make a second clone unless the owner explicitly requests it. Claude needs filesystem access to this folder. If the friend uses a different Windows account, confirm that account has access before editing.

## Critical worktree warning

- Current branch: `integration`, tracking `origin/integration`.
- Current `HEAD`: `a1f9004` — `feat: publish web privacy updates and Android app`.
- Remote: `https://github.com/Loc5783/graduation-project.git`.
- At handover time the worktree contains **69 modified tracked files, 111 untracked paths, and 1 deletion** (including this handoff file). These include substantial backend, web, mobile, IoT and documentation changes; they may be the owner's latest work.
- **Do not run** `git reset --hard`, `git clean`, `git checkout`/`switch`, `git stash`, rebases, merges, commits, or pushes until the owner has reviewed an inventory and explicitly asked for that operation. Do not overwrite the dirty worktree with a remote branch. First inspect `git status --short --branch` and preserve every current change.
- The numbers and state above are a snapshot and can change as work continues.

## What the project contains

| Folder          | Purpose                                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `backend/`      | Node.js/Express API, MongoDB models, session authentication, device ownership/sharing, privacy/export, notifications, incidents, maintenance, support and push services.                         |
| `frontend/`     | React + Vite web dashboard, account flows, settings, device dashboards, live state and privacy UI.                                                                                               |
| `mobile/`       | Expo/React Native Android app, authentication, device dashboard/details, alerts, notifications and settings.                                                                                     |
| `iot/firmware/` | ESP32 firmware projects for environment sensor, smart bin, curtain, door lock, smart plug, speaker and window sensor.                                                                            |
| `iot/gateway/`  | Python gateway/bridge between MQTT and the backend-facing live-device flow.                                                                                                                      |
| `iot/mqtt/`     | Mosquitto configuration and local broker support files. Treat local credential/config files as secrets.                                                                                          |
| `docs/`         | Architecture, design, MQTT topics, device ownership, local run instructions and prior handoff/review notes. Some reports are historical; verify their claims against current source and runtime. |

The web device modules are registered under `frontend/src/modules/` (including `smart-bin`, `smart-door-lock`, `smart-speaker`, `window-sensor`, `smart-plug`, and `environment-sensor`). The recent UI wording request was to present the smart plug as a **smart device timer**; preserve the underlying device ID and telemetry contract unless the owner asks to change them.

## Start by reading these files

1. `README.md`
2. `docs/README.md`
3. `docs/ARCHITECTURE-REFACTOR.md` — useful architecture map, but its test results and APK hash are historical snapshots, not proof of today's state.
4. `docs/HUMAN-CENTRIC-FEATURES-DESIGN.md`
5. `docs/run-local.md`
6. Relevant `backend/README.md`, `frontend/README.md`, `mobile/README.md`, and `iot/README.md` if present.
7. `git status --short --branch` before any edits.

## Local commands

PowerShell, from the project root:

```powershell
# Backend
cd D:\smart-home-privacy-dashboard\backend
npm run dev

# Web frontend (in another terminal)
cd D:\smart-home-privacy-dashboard\frontend
npm run dev

# Mobile development server (only when working on the app)
cd D:\smart-home-privacy-dashboard\mobile
npm start
```

The root README describes the usual local web ports as frontend `5180` and backend `5000`, with MongoDB expected locally. **Check the current env examples and actual listening services before assuming ports, database, credentials, or hardware are configured.** Do not start services that conflict with a running instance.

Useful quality commands, run only when appropriate to the task:

```powershell
npm test --prefix backend -- --run --fileParallelism=false
npm test --prefix frontend -- --run
npm run lint --prefix frontend
npm run build --prefix frontend
npm run lint --prefix mobile
npm run check:fcm --prefix mobile
```

These commands are references, not a claim that they were run at handover. Ask before doing long or disruptive tests against a real database, broker, account, or phone. Prefer unit tests and isolated fixtures first.

## Safety and credentials

- Never print, paste into Claude, commit, or include in reports the contents of `.env`, `*.local.*`, `google-services.json`, Firebase service-account JSON/private keys, MQTT password/ACL files, tokens, cookies, app passwords, or other secrets.
- Do not inspect or copy local secret files just to prepare the handoff. Use `.env.example` as a template and ask the owner to configure secret values locally.
- Do not send real email, push notifications, MQTT messages, device commands, or mutate production/development data without explicit task authorization and a verified test target.
- Do not claim hardware, push delivery, browser rendering, or live service success from unit-test output alone. State which evidence was actually collected.
- Preserve owner/viewer permissions and privacy boundaries. A viewer is read-only; owner-only operations must remain enforced by the backend, not only hidden in the UI.

## Recommended first Claude task

Before implementing anything, ask Claude to:

1. Read this handoff and the files listed above.
2. Produce a read-only inventory of the current dirty worktree, grouping changes into backend, web, mobile, IoT and docs; identify likely unfinished or conflicting work without modifying files.
3. Verify which reports are historical versus current source behavior. Do not rely on old test totals or APK hashes.
4. Report build/test commands available and any missing local prerequisites, without opening secret files or touching live services.
5. Wait for the owner to choose a task before editing. If asked to fix something, make the smallest scoped change, preserve all unrelated work, run only relevant checks, and report exact files plus results.

Suggested first prompt:

> Read `D:\smart-home-privacy-dashboard\CLAUDE_HANDOFF.md` and follow its preservation and secret-handling rules. Do a read-only review of the current project and dirty Git worktree. Group modified and untracked files by subsystem, summarize the architecture and the current unfinished risks, and distinguish source/test evidence from real-device or live-service evidence. Do not edit, stash, reset, clean, commit, push, start services, access secret files, or send network/device messages. Return an inventory and wait for my next instruction.

## Related materials

- Project source and Git repository: `D:\smart-home-privacy-dashboard`
- Main remote: `https://github.com/Loc5783/graduation-project.git`
- Pinout Word document previously created outside this repo (if still present): `C:\Users\PhamDinhDong\Documents\Codex\2026-10-20\b-n\Bang_cau_hinh_chan_noi_thiet_bi_SmartHome.docx`. Confirm the file exists before sharing it; it is not part of the Git repository.
- The owner previously used Antigravity/Codex for this project. Treat chat reports as context only; current files and reproducible checks take precedence.
