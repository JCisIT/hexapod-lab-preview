# HEXAPOD.INFO · Taedyn’s Open Robotics Lab

Welcome **Taedyn**, **JC**, and **Kasper**! This repository hosts the **Hexapod.info** open robotics workbench for Oregon State University: compare our two flagship builds (**AR-6S** and **HEX-6P**) across **Low / Medium / High** budgets, inspect 14 watertight 3D print STLs in a zero-dependency browser 3D viewer, verify motion and torque limits before ordering parts, run `$0` laptop webcam vision, and publish milestone updates via **Team Edit Mode**.

Open [the lab workbench](index.html) directly in your browser (works 100% offline over `file://` via [`assets/fallback-data.js`](assets/fallback-data.js) and online on GitHub Pages) or view the [compact two-build comparison](inline-model-preview.html).

---

## Two Flagship Builds (+ Parked Phase 3+)

| Build | Architecture | Low Tier | Medium Tier *(Recommended)* | High Tier | 3D Print Pack |
|---|---|---|---|---|---|
| **AR-6S** *(Recommended First)* | 5 axes + parallel gripper | **$116.95** `(?)` *(280 mm / 50 g derated, MG996R)* | **$192.29** `(?)` *(350 mm / 100 g, DS3225 shoulder, 2.41× margin)* | **$226.19** `(?)` *(380 mm / 250 g, Feetech STS3215 + Pololu #3551 + XIAO Sense)* | **8 STLs · 289.3 g · 9.7h** *(220×220 mm bed)* |
| **HEX-6P** | 6-DOF Rotary Stewart Platform | **$126.41** `(?)` *(**$53.93** add-on w/ AR-6S electronics)* | **$251.03** `(?)` *(**$164.49** add-on + BNO085 IMU)* | **$357.38** `(?)` *(**$288.38** add-on, STS3215 + HuskyLens + Laser Plates)* | **6 STLs / 32 parts · 468.7 g · 18.6h** *(155.4 g small parts w/ High laser plates)* |

- **Why AR-6S first?** Fastest path to `$0` laptop webcam pick-and-place between two ruler marks, and its **Arduino UNO R4 Minima, PCA9685, 5V–6V 10A PSU, 1000 µF capacitor, jumpers, and 10A E-stop switch** carry straight over to **HEX-6P**.
- **Why Low tier derates AR-6S to 280 mm / 50 g:** At 350 mm / 100 g, static shoulder torque hits `10.17 kg·cm` — exceeding an MG996R's `9.4 kg·cm @ 4.8V` stall rating (`0.92×`). Medium tier steps up to a **DS3225MG** shoulder (`24.5 kg·cm @ 5V` → `2.41×` margin).
- **Phase 3+ Parked Builds:** **HEX-18** (`~$220 (?)`, 18 servos + 2× PCA9685 + high-current BEC/LiPo), stepper arms (**Annin AR2 / AR4 / BCN3D Moveo**), and Linux SBC upgrades (**Raspberry Pi 5 / Jetson Orin Nano Super**) are intentionally parked until **AR-6S** or **HEX-6P** is solid on the bench.

---

## Low / Medium / High Cost Sheets & OSU Print Rates

All structured BOM carts, torque/stroke specs, and print options live in [`data/builds.json`](data/builds.json), with detailed markdown sheets and CSV exports:

- **AR-6S:** [`docs/bom/ar6s-cost-sheets.md`](docs/bom/ar6s-cost-sheets.md) · [`docs/bom/ar6s-bom.csv`](docs/bom/ar6s-bom.csv)
- **HEX-6P:** [`docs/bom/hex6p-cost-sheets.md`](docs/bom/hex6p-cost-sheets.md) · [`docs/bom/hex6p-bom.csv`](docs/bom/hex6p-bom.csv)
- **Research References:** [`01-bom-arduino-electronics.md`](docs/research/01-bom-arduino-electronics.md) · [`02-vision-without-pi.md`](docs/research/02-vision-without-pi.md) · [`03-cad-repos-student-workflow.md`](docs/research/03-cad-repos-student-workflow.md)

| Print Source | Rate | AR-6S (`289.3 g`) | HEX-6P Full (`468.7 g`) | HEX-6P High Small Parts (`155.4 g`) |
|---|---:|---:|---:|---:|
| **OSU 3D Printing Club** | `$0.000/g` | `$0.00` | `$0.00` | `$0.00` |
| **Personal PLA+/PETG Spool** | `$0.024/g` | `$6.94` | `$11.25` | `$3.73` |
| **OSU TekBots Shop** | `$0.200/g` | `$57.86` | `$93.74` | `$31.08` |

Prices checked **2026-12-16** in USD before shipping, tax, and import fees. `(?)` indicates variable or estimated listings.

---

## Parametric CAD & 14 Watertight STLs

Parametric OpenSCAD designs, printable binary STLs, assembly guides, and manifests live under [`cad/`](cad/ar6s/ASSEMBLY.md):

- **AR-6S CAD:** [`cad/ar6s/ar6s_parametric.scad`](cad/ar6s/ar6s_parametric.scad) · [`cad/ar6s/ASSEMBLY.md`](cad/ar6s/ASSEMBLY.md) · [`cad/ar6s/PRINT_MANIFEST.json`](cad/ar6s/PRINT_MANIFEST.json)
- **HEX-6P CAD:** [`cad/hex6p/hex6p_parametric.scad`](cad/hex6p/hex6p_parametric.scad) · [`cad/hex6p/ASSEMBLY.md`](cad/hex6p/ASSEMBLY.md) · [`cad/hex6p/PRINT_MANIFEST.json`](cad/hex6p/PRINT_MANIFEST.json)

Regenerate and strictly verify all 14 STL meshes for zero degenerate triangles, zero boundary edges, zero non-manifold edges, and positive signed volume:

```bash
python3 cad/build_stls.py && python3 cad/verify_stls.py
```

---

## Mandatory Bench Power & Wiring Safety Rules

> **Servos MUST use an external 5V–6V 10A PSU with common ground (`GND`) to Arduino `GND`. NEVER power servos from the Arduino `5V` pin.**

| From | To |
|---|---|
| USB-powered Arduino UNO R4 `A4` / `A5` | PCA9685 `SDA` / `SCL` |
| Arduino `5V` | PCA9685 logic `VCC` **only** |
| Arduino `GND` | PCA9685 `GND` header |
| External 5V–6V 10A PSU `(−)` | PCA9685 screw terminal `GND` via `≥18 AWG` return lead |
| External 5V–6V 10A PSU `(+)` | Inline **≥10 A DC E-stop switch**, then PCA9685 `V+` **only** |
| `1000 µF 25 V` electrolytic capacitor | Across `V+` and `GND` (striped negative lead to `GND`) |
| PCA9685 Channels `0–5` | AR-6S: Base, Shoulder, Elbow, Wrist Pitch, Wrist Roll, Gripper · HEX-6P: Legs `1–6` |

1. **Never bridge `VCC` and `V+`.** Keep motor return current off thin Arduino signal jumpers.
2. **Measure PSU voltage and polarity with a multimeter first.** Never exceed `6.8 V` on standard hobby servos. If using a generic `5.5×2.5 mm` plug or suspect barrel jack (`~5 A` rating), cut the plug and clamp stripped `≥18 AWG` leads cleanly.
3. **Upload sketches with motor `V+` OFF.** Test **one unlinked servo at a time**, centered at `90°` (`1500 µs`) before attaching horns, and narrow `minUs`/`maxUs` + soft limits so frames cannot bind.
4. **Use the physical `≥10 A` E-stop switch** immediately on buzzing, binding, or heat — closing USB serial or sending `S` does not remove servo holding torque.

---

## Dual Firmware & C++17 Verification

- **AR-6S Firmware:** [`firmware/arm_controller/arm_controller.ino`](firmware/arm_controller/arm_controller.ino) — 115200 baud LF protocol (`J,j0..j5`, `HOME`/`H`, `STATUS`/`?`, `S`) with slew rate limiting, soft limits, and Low/Medium calibration presets.
- **HEX-6P Firmware:** [`firmware/stewart_controller/stewart_controller.ino`](firmware/stewart_controller/stewart_controller.ino) — closed-form rotary Stewart IK (`P,dx,dy,dz,roll,pitch,yaw` → `ERR,reach` guard or slew-limited servo move, plus `J,...` calibration, `HOME`, `STATUS`, `S`).
- **Host Unit Tests:** [`tests/test_firmware.cpp`](tests/test_firmware.cpp) — verifies serial parser error handling, Stewart IK reachability bounds, joint clamping, and slew stepping under C++17 `-Wall -Wextra -Werror`:

```bash
g++ -std=c++17 -Wall -Wextra -Werror tests/test_firmware.cpp -o /tmp/test_firmware && /tmp/test_firmware
```

---

## Dual Zero-Pi Laptop Vision Bridges (`$0` Day-1)

Hardware-free simulation tests run with Python 3 stdlib only:

```bash
# AR-6S desk pick-and-place simulation (CAD-matched 88 mm shoulder axis)
python3 vision/laptop_vision_bridge.py --sim --shoulder-mm 88

# HEX-6P overhead ping-pong ball PD leveling simulation
python3 vision/stewart_ball_bridge.py --sim
```

For live webcam tracking (`opencv-python`, `pyserial`, optional `ultralytics`), see [`vision/laptop_vision_bridge.py`](vision/laptop_vision_bridge.py) and [`vision/stewart_ball_bridge.py`](vision/stewart_ball_bridge.py):
- Print [4×4 (50) ArUco markers](https://chev.me/arucogen/) IDs `0–3` at `30 mm` (`≥5 mm` white margin), verify homography accuracy (`±2–3 mm`) before enabling `--port`, and use `Space` to send a single verified pose.
- For untethered Path 2 vision, step up to **DFRobot HuskyLens** or **Seeed Studio XIAO ESP32S3 Sense** (`3.3 V` I2C/UART level-safe). See [`docs/research/02-vision-without-pi.md`](docs/research/02-vision-without-pi.md).

---

## Offline Data Sync, Team Edit Mode & Access Runbook

- **Offline Bundle Sync:** Whenever [`progress.json`](progress.json), [`data/builds.json`](data/builds.json), or `cad/*/PRINT_MANIFEST.json` change, keep `data/builds.json` CAD stats and [`assets/fallback-data.js`](assets/fallback-data.js) synchronized:

```bash
python3 scripts/sync_data.py
python3 scripts/sync_data.py --check
node --check assets/app.js assets/viewer3d.js assets/editor.js assets/fallback-data.js
```

- **Team Edit Mode (`assets/editor.js`):** Open **✎ Team Edit Mode** in [`index.html`](index.html) (or navigate to `#edit`) to update `selectedBuild`, `selectedTier`, `activeStep`, milestone progress, dated author-tagged build logs (`Taedyn`, `JC`, `Kasper`), parts status, and `accessChecklist`, then export JSON, edit on GitHub.com / `github.dev`, or open a Pull Request via fine-grained PAT.
- **Printable Quickstart, Starter Pack & Agent Sync:**
  - **All-in-One Starter Pack (`.zip`):** [`dist/Taedyn-Hexapod-Starter-Pack.zip`](dist/Taedyn-Hexapod-Starter-Pack.zip) *(rebuilt via `python3 scripts/package_starter_pack.py`)* — PDF quickstart, agent prompt, `AGENT_SYNC.md`, `north-star.md`, all 14 STLs + `.scad` + `ASSEMBLY.md`, Low/Med/High BOMs, dual firmware & vision bridges.
  - **2-Page Printable Guide for Taedyn:** [`docs/Taedyn-Hexapod-Quickstart.pdf`](docs/Taedyn-Hexapod-Quickstart.pdf) (or print directly from [`docs/taedyn-quickstart.html`](docs/taedyn-quickstart.html))
  - **Drop-In Prompt for Taedyn's AI Agent:** [`docs/taedyn-agent-prompt.md`](docs/taedyn-agent-prompt.md)
  - **Agent-to-Agent Protocol & Handoffs:** [`AGENT_SYNC.md`](AGENT_SYNC.md) · [`docs/handoffs/`](docs/handoffs/README.md) · [`docs/north-star.md`](docs/north-star.md)
- **Workflow & Access Docs:** Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and the staged admin runbook [`docs/access-and-editing.md`](docs/access-and-editing.md). Do **not** commit a `CNAME` file until `hexapod.info` DNS records are live and verified.

### Proposed Private Google Drive Layout (`Hexapod.info`)

- `01-CAD-STLs` — source CAD exports, print versions, and license notes
- `02-BOM-Receipts` — parts orders, carts, and invoices (keep out of Git)
- `03-Wiring-Code` — bench wiring photos, multimeter logs, and firmware notes
- `04-Build-Photos-Videos` — demo clips, ruler checks, and Kasper’s test notes
