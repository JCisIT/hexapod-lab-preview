# Contributing to Hexapod.info

Welcome **Taedyn**, **JC**, and **Kasper**! This repo powers the open robotics workbench at **Hexapod.info** (`AR-6S` serial robotic arm, `HEX-6P` rotary Stewart platform, and the `HEX-18` reference).

Keep the workflow lightweight: mid-week bench experiments can live on a branch or in local drafts, and whenever a real milestone or bench observation happens, update `progress.json` so the live page reflects reality.

---

## Team Roles

- **Taedyn (`LegionsEnd`)**: Build selection, 3D printing/CAD at OSU, electronics wiring, firmware calibration, vision demos, and merging milestone PRs.
- **JC (`JCisIT`)**: Repo setup, CI/Pages automation, code/BOM review when asked, and admin handoff.
- **Kasper**: Bench testing observer — repeatability feedback, ruler checks, and honest test notes (what moved cleanly, what jittered, what was hardest to repeat).

---

## Three Ways to Edit `progress.json` & Lab Progress

### 1. In-Site Team Edit Mode (Fastest for Milestone & Log Updates)

Open the lab page (`index.html`) and launch **Team Edit Mode** (`window.HexapodEditor.open()`).

Inside the studio you can edit:
- **Build & Cost Tier Choice**: `selectedBuild` (`ar6s` or `hex6p`), `selectedTier` (`low`, `medium`, or `high`), and the `activeStep` headline.
- **Milestones**: phase `status` (`todo`, `doing`, `done`), `percent` (`0–100`), and one-sentence observed `note`.
- **Build Log & Kasper Notes**: append dated entries with author (`Taedyn`, `JC`, or `Kasper`), or edit/remove entries.
- **Parts Tracker**: update hardware status (`Proposed`, `Ordered`, `Delivered`, `Verified`, or custom notes like `Verify before use`) and add new part rows.
- **Access & Handoff Checklist**: track `accessChecklist` setup steps.

All changes auto-save to your browser's `localStorage` (`hexapod_progress_draft_v1`) and update the page preview live with a **Local draft active** indicator. Use **Discard Local Draft** or **Reset to Live** anytime.

When ready to publish from the **Publish & Export** tab, pick one of three paths:
1. **Publish via GitHub API (Token optional)**: Paste a repo-scoped fine-grained Personal Access Token (stored in `sessionStorage` by default; check *Remember PAT* only on your personal machine) and choose **Open Pull Request (Recommended)** or **Direct Commit**.
2. **Download / Copy JSON**: 1-click copy or download `progress.json` to commit manually or paste on GitHub.
3. **Edit on GitHub Web UI**: Jump directly to `progress.json` on `github.com` or open the full repository in `github.dev`.

### 2. GitHub.com / `github.dev` Web Editor (No Local Setup)

1. Open `progress.json` in the GitHub web interface (or press `.` anywhere in the repo on GitHub to launch `github.dev`).
2. Update `updated`, `activeStep`, `milestones`, `log`, `parts`, or `accessChecklist`.
3. Create a new branch and open a **Pull Request** using the PR template.
4. Once the GitHub Actions `validate` check turns green, merge the PR and GitHub Pages redeploys automatically.

### 3. Local Git / GitHub Codespaces (Code, CAD, Firmware, Vision)

Taedyn's **GitHub Student Developer Pack** includes Pro-level **GitHub Codespaces** if you don't want to install tools locally, or clone with Git:

```bash
git checkout -b milestone/phase-1-first-motion
# Make code, CAD, or progress.json changes
```

---

## How `progress.json`, `data/builds.json`, and `scripts/sync_data.py` Stay Synced

- **`progress.json`**: Live project state (chosen build/tier, `activeStep`, milestones, build log, parts tracker, and `accessChecklist`).
- **`data/builds.json`**: Structured build definitions, verified BOM carts, cost tiers, servo specs, and simulation parameters.
- **`scripts/sync_data.py`**: Keeps generated offline fallback/snapshot files (such as `assets/fallback-data.js` and embedded page snapshots) synchronized with `data/builds.json` and `progress.json`.

Whenever you modify `data/builds.json` or `progress.json` locally:

```bash
python3 scripts/sync_data.py
python3 scripts/sync_data.py --check
```

If CI reports a sync mismatch on a web-edited PR, pull the branch locally (or in Codespaces), run `python3 scripts/sync_data.py`, and push the updated generated files.

---

## Local Validation Checklist (Matches CI)

Before opening or merging a Pull Request, run the same checks as `.github/workflows/validate-and-deploy.yml`:

```bash
# 1. Validate JSON syntax
python3 - <<'PY'
import json
from pathlib import Path
for f in [
    "progress.json",
    "data/builds.json",
    "cad/ar6s/PRINT_MANIFEST.json",
    "cad/hex6p/PRINT_MANIFEST.json",
]:
    json.loads(Path(f).read_text(encoding="utf-8"))
    print("OK:", f)
PY

# 2. Verify generated data & offline snapshots match
python3 scripts/sync_data.py --check

# 3. Verify CAD STL meshes and manifests
python3 cad/verify_stls.py

# 4. Build and run C++ firmware protocol & kinematics tests
g++ -std=c++17 -Wall -Wextra -Werror tests/test_firmware.cpp -o /tmp/test_firmware && /tmp/test_firmware

# 5. Run hardware-free laptop vision simulations
python3 vision/laptop_vision_bridge.py --sim --shoulder-mm 88
python3 vision/stewart_ball_bridge.py --sim

# 6. Syntax-check browser JS modules
node --check assets/app.js assets/viewer3d.js assets/editor.js assets/fallback-data.js
```

---

## Mandatory Bench Safety Rules (Before Powering Servos)

1. **External PSU only**: Servos MUST use an external **5 V–6 V 10 A** power supply with common ground (`GND`) tied to Arduino `GND`. **NEVER** power servos from the Arduino `5V` pin.
2. **Keep `VCC` and `V+` isolated**: Connect Arduino `5V` only to PCA9685 logic `VCC`. Never bridge `VCC` and servo `V+`.
3. **Physical cutoff & bulk capacitance**: Wire a DC-rated cutoff switch (`>= 10 A`) on servo `V+`, a `1000 uF 25 V` capacitor across `V+` and `GND` (striped negative lead to `GND`), and `>= 18 AWG` supply leads.
4. **Upload with motor power OFF**: Switch servo `V+` off before wiring, uploading Arduino sketches, or swapping horns.
5. **One unloaded servo at a time**: The first PWM pulse can snap a servo to its commanded target immediately. Test one unlinked servo at a time, center at `90°` before mounting horns, and calibrate pulse widths and soft limits before assembling links.
6. **Physical restraint & kill switch**: Clamp the base, support the arm, keep fingers out of pinch zones, and flip the physical `V+` cutoff switch immediately on buzzing, binding, or heating. Unplugging USB or closing Python does **not** remove servo `V+` power.

---

## What Stays Out of Git

- **Do NOT commit** personal orders, invoices, receipts, shipping addresses, or phone numbers — store those in private Google Drive under `Hexapod.info/02-BOM-Receipts`.
- **Do NOT commit** GitHub Personal Access Tokens (PATs), `.env` secrets, or passwords.
- **Do NOT commit** a `CNAME` file until custom domain DNS for `hexapod.info` is configured and verified.
