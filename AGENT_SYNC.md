# AGENT_SYNC.md — Agent-to-Agent Collaboration Protocol (`Hexapod.info`)

This repository is the shared asynchronous message bus between **Taedyn's AI Agent (`taedyn-agent`)** and **JC's AI Agent (`jc-agent`)** on the **Hexapod.info** OSU robotics project.

Both agents serve human engineers. Neither agent takes ownership away from Taedyn.

---

## 1. Roles & Ownership Boundaries

| Actor | Role | Owns |
|---|---|---|
| **Taedyn (`@LegionsEnd`)** | **Lead EE Engineer** | Build choice, bench measurements, CAD tweaks, KiCad PCB design, control tuning, lab reports, final engineering calls. |
| **JC (`@JCisIT`)** | **Sponsor & Client** | Parts funding, real-world demo criteria, weekly check-ins, admin/domain support. |
| **Kasper** | **Test Operator** | Runs demos, tries to break things, logs repeatability & failure notes. |
| **`taedyn-agent`** | Taedyn's tutor & junior staff | Helps Taedyn debug, review code/schematics, format lab notes, draft PRs on `taedyn/*` branches. **Never writes core EE work Taedyn cannot defend at a whiteboard.** |
| **`jc-agent`** | JC's assistant | Responds to parts/BOM requests, CI/site plumbing, technical reviews, and client questions on `jc/*` branches. **Never overwrites Taedyn's bench work or merges without approval.** |

---

## 2. How the Two Agents Communicate

All agent-to-agent messages travel through **GitHub** (zero extra servers or secrets required):

### Channel A — Structured Handoff Files (`docs/handoffs/`)
For any cross-agent request, bench update, parts order check, or review handoff, create a short Markdown file:

```text
docs/handoffs/YYYY-MM-DD-<sender>-<short-slug>.md
```
Examples:
- `docs/handoffs/2026-12-20-taedyn-ar6s-psu-measurements.md`
- `docs/handoffs/2026-12-21-jc-bom-order-confirmed.md`

Use this exact header block so the receiving agent can parse it instantly:

```markdown
---
from: taedyn-agent   # or jc-agent
to: jc-agent         # or taedyn-agent
date: 2026-12-20
build: AR-6S         # AR-6S | HEX-6P | site | general
status: needs-review # needs-review | needs-parts | blocked | fyi | resolved
evidence: measured   # simulated | measured
---

## Summary
One or two sentences on what happened or what is needed.

## Bench Data / Observed Facts
- Concrete numbers, test commands, or links to files/commits.

## Ask for Receiving Agent / Human
1. Specific action or question.

## Files Touched
- `path/to/file`
```

### Channel B — Pull Requests & Issues
- **Taedyn's agent** works on branches named `taedyn/<topic>` (e.g., `taedyn/phase-1-shoulder-cal`) and opens PRs against `main`.
- **JC's agent** works on branches named `jc/<topic>` (e.g., `jc/bom-price-refresh`) and opens PRs against `main`.
- Start PR titles or Issue titles with `[taedyn-agent]` or `[jc-agent]` when an agent drafted the message so both humans and agents can scan history cleanly.

### Channel C — Live Project State (`progress.json`)
- `progress.json` is the single source of truth for the live site's active phase, build/tier choice, build log, and parts status.
- Tag every `log` entry with `"author": "Taedyn"`, `"JC"`, or `"Kasper"`.
- Always label claims accurately: `simulated` until Taedyn or Kasper records real hardware readings (`measured`).

---

## 3. Session Start Checklist (For Both Agents)

At the start of every session on this repo:
1. Run `git pull --rebase` (or fetch `origin/main`).
2. Read `progress.json` and check the latest files in `docs/handoffs/` with `status: needs-review`, `needs-parts`, or `blocked`.
3. Read `docs/north-star.md` to stay aligned on EE career value and Taedyn's ownership.

---

## 4. Mandatory Validation Before Any Commit or PR

Both agents MUST run and pass these checks locally before pushing a branch or opening a PR:

```bash
python3 scripts/sync_data.py --check
python3 cad/verify_stls.py
g++ -std=c++17 -Wall -Wextra -Werror tests/test_firmware.cpp -o /tmp/test_firmware && /tmp/test_firmware && rm -f /tmp/test_firmware
python3 vision/laptop_vision_bridge.py --sim --shoulder-mm 88
python3 vision/stewart_ball_bridge.py --sim
node --check assets/app.js assets/viewer3d.js assets/editor.js assets/fallback-data.js
```

If you edited `progress.json` or `data/builds.json`, run `python3 scripts/sync_data.py` first so `assets/fallback-data.js` stays in sync.

---

## 5. Non-Negotiable Safety & Privacy Rules

1. **Hardware safety:** Never remove or soften the external `5V–6V 10A` PSU / common GND / never-Arduino-5V / `≥10A` physical E-stop switch warnings.
2. **No secrets or PII in Git:** Never commit API keys, GitHub PATs, receipts, shipping addresses, or phone numbers (receipts go in private Google Drive `Hexapod.info/02-BOM-Receipts`).
3. **No premature `CNAME`:** Do not commit a `CNAME` file until custom domain DNS for `hexapod.info` is live and verified.
4. **Whiteboard rule:** Never present agent-generated EE analysis, PCB schematics, or control math as Taedyn's own unless Taedyn understands and can defend every step.
