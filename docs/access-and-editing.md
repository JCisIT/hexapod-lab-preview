# Access Governance & Staged Admin Runbook (`Hexapod.info`)

> **STOP — DO NOT RUN WITHOUT JC'S EXPLICIT GO-AHEAD**
>
> This document is a **staged administrative runbook only**.
> **Zero external actions** (no GitHub collaborator invites, no `git push`, no branch protection changes, no DNS edits, no Google Drive shares, and no emails) should be executed until **JC explicitly approves each step**.

---

## 1. Known Pending Details & Current State

| Item | Value / Status | Notes |
|---|---|---|
| Taedyn GitHub username | `LegionsEnd` | Confirmed (`beans_legion` returned 404). |
| Taedyn personal email (Drive) | *(kept out of the repo — JC has it)* | Used for Google Drive sharing only; never commit it to this public repo. |
| Taedyn school email (GitHub Pack) | `@oregonstate.edu` | Taedyn adds/verifies this on his personal GitHub account himself. |
| Current preview repo (`origin`) | `JCisIT/hexapod-lab-preview` | Active git remote on `main`. |
| Target student portfolio repo (Option B) | `LegionsEnd/hexapod-info` | Optional transfer/fork once Taedyn is ready to own the portfolio. |
| Target custom domain | `hexapod.info` | **WARNING: Do NOT commit `CNAME` until DNS records below are live and verified!** Commit `c30e183` intentionally removed `CNAME` so `github.io` preview works cleanly. |
| Kasper access | Public GitHub Pages URL + Drive Viewer/Commenter | Kasper does not need GitHub write access; he can view the public site and leave notes via Issues or Drive. |

---

## 2. Staged GitHub Collaborator & Repo Ownership Options

Choose **Option A** to get started immediately on the preview repo, or **Option B** to place primary portfolio ownership under Taedyn's account.

### Option A: Add `LegionsEnd` to `JCisIT/hexapod-lab-preview` (Recommended First)

#### Web UI Steps (Staged)
1. Open `https://github.com/JCisIT/hexapod-lab-preview/settings/access`.
2. Click **Add people** and search for **`LegionsEnd`**.
3. Assign role **`Write`** (or **`Maintain`** so Taedyn can manage branches/Pages settings without Admin delete privileges).
4. Once `LegionsEnd` accepts the invite, update `.github/CODEOWNERS` by uncommenting:
   ```text
   * @JCisIT @LegionsEnd
   ```

#### CLI Equivalent (`gh api`) — DO NOT RUN WITHOUT JC'S EXPLICIT GO-AHEAD

```bash
# ==============================================================================
# WARNING: STAGED COMMAND — DO NOT RUN WITHOUT JC'S EXPLICIT GO-AHEAD
# ==============================================================================

# Option A1: Invite LegionsEnd with Write (push) access
gh api --method PUT \
  -H "Accept: application/vnd.github+json" \
  /repos/JCisIT/hexapod-lab-preview/collaborators/LegionsEnd \
  -f permission=push

# Option A2 (alternative): Invite LegionsEnd with Maintain access
# gh api --method PUT \
#   -H "Accept: application/vnd.github+json" \
#   /repos/JCisIT/hexapod-lab-preview/collaborators/LegionsEnd \
#   -f permission=maintain
```

---

### Option B: Transfer / Fork to `LegionsEnd/hexapod-info` with `JCisIT` as Collaborator

Use this option when Taedyn is ready to host the canonical repo under `github.com/LegionsEnd/hexapod-info`.

#### Path B1 — Transfer `JCisIT/hexapod-lab-preview` → `LegionsEnd` (Staged UI Steps)
1. JC opens `https://github.com/JCisIT/hexapod-lab-preview/settings` → **Danger Zone** → **Transfer ownership**.
2. Enter target owner `LegionsEnd` (Taedyn accepts transfer email/notification and can rename repo to `hexapod-info`).
3. Taedyn opens `https://github.com/LegionsEnd/hexapod-info/settings/access` and invites **`JCisIT`** with **`Write`** (`push`) access.
4. Update local clone remote:
   ```bash
   # DO NOT RUN WITHOUT JC'S EXPLICIT GO-AHEAD
   git remote set-url origin https://github.com/LegionsEnd/hexapod-info.git
   ```

#### Path B2 — Taedyn Creates/Forks `LegionsEnd/hexapod-info` (Staged CLI for Taedyn)
```bash
# ==============================================================================
# WARNING: STAGED COMMAND (RUN BY TAEDYN) — DO NOT RUN WITHOUT GO-AHEAD
# ==============================================================================
gh api --method PUT \
  -H "Accept: application/vnd.github+json" \
  /repos/LegionsEnd/hexapod-info/collaborators/JCisIT \
  -f permission=push
```

---

## 3. Staged Branch Protection "Seatbelt" Rule on `main`

Policy goal (from `docs/research/03-cad-repos-student-workflow.md`):
> Protect `main` only enough that the live site cannot be wiped by a bad push: require a pull request to merge, require CI validation to pass, and allow Taedyn to merge milestone PRs without waiting on a second approval. **A seatbelt, not a review board.**

#### Web UI Steps (Staged)
1. Go to **Settings → Branches → Add classic branch protection rule** (or Ruleset).
2. Branch name pattern: `main`.
3. Enable **Require a pull request before merging** and set **Required number of approvals before merging** to **`0`** (unless you explicitly want 1-person review later).
4. Enable **Require status checks to pass before merging** → require **`Validate JSON, CAD, Firmware, Vision, and JS`**.
5. Keep **Allow force pushes** and **Allow deletions** unchecked.

#### CLI Equivalent (`gh api`) — DO NOT RUN WITHOUT JC'S EXPLICIT GO-AHEAD

```bash
# ==============================================================================
# WARNING: STAGED COMMAND — DO NOT RUN WITHOUT JC'S EXPLICIT GO-AHEAD
# Replace OWNER/REPO with LegionsEnd/hexapod-info if using Option B.
# ==============================================================================
gh api --method PUT \
  -H "Accept: application/vnd.github+json" \
  /repos/JCisIT/hexapod-lab-preview/branches/main/protection \
  --input - <<'JSON'
{
  "required_status_checks": {
    "strict": true,
    "contexts": [
      "Validate JSON, CAD, Firmware, Vision, and JS"
    ]
  },
  "enforce_admins": false,
  "required_pull_request_reviews": {
    "dismiss_stale_reviews": false,
    "require_code_owner_reviews": false,
    "required_approving_review_count": 0
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
```

---

## 4. Staged GitHub Pages Activation

The CI workflow `.github/workflows/validate-and-deploy.yml` builds and deploys the static root (`.`) via `actions/configure-pages@v5` and `actions/deploy-pages@v4` on pushes to `main`.

#### Web UI Steps (Staged)
1. Open **Settings → Pages**.
2. Under **Build and deployment → Source**, select **`GitHub Actions`**.
3. Do **not** enter a custom domain yet unless DNS is configured (Section 6).

#### CLI Equivalent (`gh api`) — DO NOT RUN WITHOUT JC'S EXPLICIT GO-AHEAD

```bash
# ==============================================================================
# WARNING: STAGED COMMAND — DO NOT RUN WITHOUT JC'S EXPLICIT GO-AHEAD
# ==============================================================================
gh api --method POST \
  -H "Accept: application/vnd.github+json" \
  /repos/JCisIT/hexapod-lab-preview/pages \
  -f build_type=workflow
```

---

## 5. Fine-Grained GitHub PAT Setup Guide (For In-Site Team Edit Mode)

Team Edit Mode (`assets/editor.js`) can publish `progress.json` directly from the browser using a **fine-grained Personal Access Token (PAT)** scoped strictly to this single repository.

### Creating the PAT (For Taedyn or JC)
1. Sign in to GitHub and visit: `https://github.com/settings/tokens?type=beta`
2. Click **Generate new token**.
3. Fill out:
   - **Token name**: `hexapod-info-team-edit`
   - **Expiration**: `90 days` (or end of semester)
   - **Resource owner**: `JCisIT` (Option A) or `LegionsEnd` (Option B)
   - **Repository access**: Select **Only select repositories** → pick **only** `hexapod-lab-preview` (or `hexapod-info`). **Never grant all-repository access.**
4. Under **Repository permissions**, grant only:
   - **Contents**: `Read and write`
   - **Pull requests**: `Read and write` *(required for PR mode; Direct mode uses Contents only)*
   - **Metadata**: `Read-only` *(auto-selected)*
5. Click **Generate token** and copy it once.

### Security Handling in `assets/editor.js`
- By default, Team Edit Mode stores the PAT **only in `sessionStorage`** (automatically wiped when the browser tab closes).
- Only check **"Remember PAT in localStorage on this device"** on a trusted personal laptop.
- Use **"Clear Token"** on shared lab computers (such as DAMLab or Merryfield workstations).
- **Never** hardcode, commit, or paste a PAT into issues, PR comments, or chat.
- Remember: no token is needed at all if using **Download / Copy JSON** or **Edit on GitHub Web UI**.

---

## 6. Staged Custom Domain DNS Records (`hexapod.info`)

> **WARNING: DO NOT COMMIT A `CNAME` FILE UNTIL DNS IS LIVE AND VERIFIED!**
> Committing `CNAME` before DNS points to GitHub Pages can break preview URLs and HTTPS provisioning.

When JC is ready to attach `hexapod.info` at the domain registrar:

| Type | Host / Name | Target / Value | Notes |
|---|---|---|---|
| `A` | `@` (`hexapod.info`) | `185.199.108.153` | GitHub Pages IPv4 #1 |
| `A` | `@` (`hexapod.info`) | `185.199.109.153` | GitHub Pages IPv4 #2 |
| `A` | `@` (`hexapod.info`) | `185.199.110.153` | GitHub Pages IPv4 #3 |
| `A` | `@` (`hexapod.info`) | `185.199.111.153` | GitHub Pages IPv4 #4 |
| `AAAA` *(optional)* | `@` (`hexapod.info`) | `2606:50c0:8000::153` | GitHub Pages IPv6 #1 |
| `AAAA` *(optional)* | `@` (`hexapod.info`) | `2606:50c0:8001::153` | GitHub Pages IPv6 #2 |
| `AAAA` *(optional)* | `@` (`hexapod.info`) | `2606:50c0:8002::153` | GitHub Pages IPv6 #3 |
| `AAAA` *(optional)* | `@` (`hexapod.info`) | `2606:50c0:8003::153` | GitHub Pages IPv6 #4 |
| `CNAME` | `www` | `jcisit.github.io.` *(Option A)* or `legionsend.github.io.` *(Option B)* | Redirects `www.hexapod.info` |

### Staged Post-DNS Verification & Activation (DO NOT RUN UNTIL DNS PROPAGATES)
```bash
# Read-only DNS propagation check (safe to run after registrar edit)
dig +short hexapod.info A
dig +short www.hexapod.info CNAME
```
Only after all four `185.199.108-111.153` `A` records resolve:
1. Open Repo **Settings → Pages → Custom domain**, enter `hexapod.info`, and click **Save**.
2. Commit `CNAME` containing `hexapod.info` (once GitHub verifies DNS).
3. Enable **Enforce HTTPS** once the TLS certificate finishes provisioning.

---

## 7. Staged Google Drive `Hexapod.info` Folder Tree

Create a private shared folder structure in Google Drive so receipts, raw CAD backups, and bench media stay organized without cluttering or leaking onto the public GitHub repo:

```text
Hexapod.info/
├── 01-CAD-STLs/             # Source CAD (Onshape/Fusion exports), print versions, license notes
├── 02-BOM-Receipts/         # Parts orders, vendor carts, invoices (NEVER commit to GitHub)
├── 03-Wiring-Code/          # Bench wiring photos, multimeter logs, firmware notes
└── 04-Build-Photos-Videos/  # Demo clips, ruler measurements, Kasper's bench test notes
```

### Staged Drive Sharing Permissions (DO NOT SHARE WITHOUT JC'S GO-AHEAD)
- **Taedyn’s personal Google account** → **Editor** on `Hexapod.info/`
- **Kasper** → **Viewer** or **Commenter** on `Hexapod.info/` (or specifically `04-Build-Photos-Videos/` so he can watch demos and leave feedback without accidentally altering BOM receipts or CAD files)

---

## 8. Staged Onboarding Message Draft for Taedyn (DO NOT SEND WITHOUT JC'S GO-AHEAD)

> **Subject / Text Draft for Taedyn (`LegionsEnd`):**
>
> Hey Taedyn! We staged the Hexapod.info robotics lab preview for you (`AR-6S` serial arm first recommendation, `HEX-6P` Stewart platform option, interactive kinematics/3D simulator, laptop vision scripts, and a built-in Team Edit Studio for updating milestones and build logs).
>
> Three quick setup steps when you're ready:
> 1. **Confirm GitHub (`LegionsEnd`) & Student Pack**: Add and verify your `@oregonstate.edu` email on GitHub, then apply for the GitHub Student Developer Pack (`github.com/settings/education/benefits`) for free GitHub Pro, Copilot Student, Codespaces, and a free domain perk. Let me know once you accept the repo invite (`JCisIT/hexapod-lab-preview`) or if you'd prefer to host it directly under `LegionsEnd/hexapod-info` with me as a collaborator.
> 2. **Pick your first build & update `progress.json`**: Open the lab site, test `AR-6S` vs `HEX-6P` in the simulator, and use **Team Edit Mode** (or edit `progress.json` directly on GitHub) to lock in your build choice and Phase 0 notes for Kasper and me.
> 3. **Google Drive & bench safety**: I'm setting up our shared `Hexapod.info` Google Drive folders (`01-CAD-STLs`, `02-BOM-Receipts`, `03-Wiring-Code`, `04-Build-Photos-Videos`) for your personal Google account (and Viewer/Commenter access for Kasper). Before powering any servo, remember: external 5V–6V 10A PSU + common ground + physical cutoff switch only — never Arduino 5V!
