# HEX-6P Rotary Stewart Platform — Print & Assembly Guide

Parametric 3D CAD pack for the **HEX-6P 6-DOF rotary Stewart platform** matching the exact kinematics in [`index.html`](../../index.html):
- Base servo horn plane radius: `R_b = 125.0 mm` (`a_i = 60°·i − 18°·sign_i`)
- Top ball-joint anchor radius: `R_p = 90.0 mm` (`b_i = 60°·i + 18°·sign_i`)
- Rotary horn length: `a = 25.0 mm` (`04_servo_horn_25mm.stl`)
- Push-rod length (ball-center to ball-center): `s = 155.0 mm` (neutral top plate height `Z = 145.0 mm` above shaft axis)
- Master OpenSCAD source: [`hex6p_parametric.scad`](hex6p_parametric.scad)
- Print manifest: [`PRINT_MANIFEST.json`](PRINT_MANIFEST.json)

---

## 1. Recommended Slicer & Print Settings

All 6 `.stl` files orient flat on `Z = 0` with zero overhangs needing supports (optional light bridging support inside `03_servo_mount_bracket.stl` bay if your printer bridges >40 mm poorly):

| Parameter | Recommended Value | Notes |
|---|---|---|
| **Layer Height** | `0.20 mm` | Clean M3/M4 clearances and `Ø6.0 mm` horn spline bore |
| **Perimeters / Walls** | `4 walls` (`1.6 mm`) | Essential for `04_servo_horn_25mm` torque transfer & `03_servo_mount_bracket` stiffness |
| **Infill** | `25% Gyroid` | Rigid base/top plates without excessive moving mass on the top deck |
| **Material** | `PLA+` or `PETG` | PETG recommended for brackets and horns under continuous holding load |
| **Minimum Bed Size** | `256 × 256 mm` | `01_base_hex_plate.stl` is `239.0 mm` flat-to-flat (`276.0 mm` corner-to-corner; orient corners diagonally on a `256 × 256` bed or check printable corner margins in your slicer; `280 × 280` prints unrotated) |

### Printed Parts Summary

| File | Print Qty | BBox (mm) | Mass Each | Mass Total | Time Total |
|---|---:|---|---:|---:|---:|
| `01_base_hex_plate.stl` | 1 | `239.0 × 276.0 × 8.0` | `209.8 g` | `209.8 g` | `367 min` |
| `02_top_motion_plate.stl` | 1 | `183.6 × 200.0 × 10.0` | `103.5 g` | `103.5 g` | `183 min` |
| `03_servo_mount_bracket.stl` | 6 | `54.0 × 28.0 × 46.0` | `16.5 g` | `99.0 g` | `282 min` |
| `04_servo_horn_25mm.stl` | 6 | `38.0 × 14.0 × 6.0` | `2.4 g` | `14.4 g` | `48 min` |
| `05_rod_end_clevis_spacer.stl` | 12 | `10.0 × 10.0 × 8.0` | `0.6 g` | `7.2 g` | `96 min` |
| `06_base_leg_foot.stl` | 6 | `24.0 × 24.0 × 32.0` | `5.8 g` | `34.8 g` | `138 min` |
| **Total** | **32 parts** | — | — | **`468.7 g`** | **`1114 min` (~18.6 hr)** |

---

## 2. Mechanical Hardware & Fasteners Needed

| Subsystem | Qty | Specification |
|---|---:|---|
| **Identical Rotary Servos** | 6 | `MG996R` (budget) or `DS3218 MG` (low-play, recommended) — do **not** mix servo models |
| **Push-Rods & Ball Joints** | 12 | `M3` aluminum ball-joint rod ends (`±20°–25°` swing) + `6×` `M3` threaded rods cut to exact equal length so ball-center to ball-center = **`155.0 mm`** |
| **Servo Bracket → Base Plate** | 12 | `M3 × 16` socket head cap screws + `M3` nylock nuts & washers (2 per bracket) |
| **Servos → Mount Brackets** | 24 | `M3 × 12` screws + `M3` nylock nuts (4 per servo) |
| **25T Horn Tie-Downs** | 24 | `M2.5 × 8` screws (4 per `04_servo_horn_25mm` into 25T aluminum clamp hub) + `6×` `M3` spline center screws |
| **Rod Ends → Horns & Top Plate** | 12 | `M3 × 20` bolts + `M3` locknuts + `12×` `05_rod_end_clevis_spacer.stl` (`8 mm` standoffs) |
| **Base Riser Feet** | 6 | `M4 × 45` bolts + `M4` nuts/washers (through `06_base_leg_foot` `32 mm` risers + `8 mm` base plate) |
| **Under-Plate Electronics** | 8 | `M3 × 10` standoffs/nuts for `UNO R4` (`+Y` bay) + `PCA9685` (`−Y` bay, `55.9 × 19.1 mm`), optional `4× M3 × 8` for `BNO085` IMU (`20 × 20 mm` center square on top plate) |

---

## 3. Servo Orientation, Horn Centering (90°), & Mirrored Pairs

Because adjacent legs sit in **mirrored pairs** (`sign = −1` for legs `0, 2, 4`; `sign = +1` for legs `1, 3, 5`):

1. **Bracket & servo placement on `01_base_hex_plate`:**
   - All 6 `03_servo_mount_bracket` parts are identical, facing **radially outward** so every servo spline sits on the `R = 125.0 mm` circle at `18°, 42°, 138°, 162°, 258°, 282°`.
   - Within each pair (`18°/42°`, `138°/162°`, `258°/282°`), mount the two servos **mirrored** so their output shaft ends point **toward** the pair centerline (`30°, 150°, 270°`), placing the `40.5 mm` bodies away from each other with `>13 mm` center gap.
2. **Center every servo at 90° BEFORE fitting horns (`V+` power safety):**
   - Wire `Arduino GND → PCA9685 GND`, `Arduino 5V → PCA9685 VCC` (logic only), and external `5 V–6 V 10 A` PSU through a `10 A DC` E-stop switch to `PCA9685 V+` with `1000 µF 25 V` capacitor across `V+` / `GND`.
   - Test **one unloaded servo at a time** at `90°` (`1500 µs` neutral). Power off `V+` once centered.
3. **Fit `04_servo_horn_25mm.stl` horizontally (`α = 0°`):**
   - At `90°`, orient each horn **horizontal** (parallel to the base plate) pointing in its tangential horn-plane vector `β_i = a_i + sign_i · 90°`:
     - **Even legs (`i = 0, 2, 4`, `sign = −1`)**: horn points **clockwise** (`−90°` from radial). Positive heave tilts horn **upward** (`+α`).
     - **Odd legs (`i = 1, 3, 5`, `sign = +1`)**: horn points **counter-clockwise** (`+90°` from radial). Because these servos face opposite in mirrored pairs, their firmware angle sign must be **inverted** (`90° − α_deg` vs `90° + α_deg`)! Verify each leg individually with a small `±10°` test command before attaching push-rods.

---

## 4. Safe Mechanical Check Before Power-On

1. **Equalize push-rod lengths:** Measure all 6 assembled push-rods (`ball-center` to `ball-center`) with calipers and adjust threaded rod ends until all 6 match `155.0 ± 0.3 mm`.
2. **Spacer check:** Ensure one `05_rod_end_clevis_spacer.stl` sits between each ball-joint eye and `04_servo_horn_25mm` (or `02_top_motion_plate`) so the rod end clears `±25°` articulation without binding on screw heads or the plate lip.
3. **Unpowered articulation check:** With horns detached from servo splines (or servos unpowered/free), gently move the top plate through `±15 mm` surge/sway/heave and `±12°` roll/pitch/yaw to confirm zero rod-end lockup, zero spacer collision, and zero wire pinch through the `Ø74 mm` center aperture.
4. **First power-on:** Verify `L1–L6` lengths in the simulator (`index.html`) are within `130–180 mm` and `|L| <= hypot(M, N)` for your target pose, keep a hand on the physical `10 A` V+ cutoff switch, and test pure heave (`dz = ±10 mm`) first so any inverted mirrored channel is caught immediately before full 6-DOF motion.
