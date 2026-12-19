# AR-6S Serial Robot Arm — Print & Assembly Guide

Parametric 3D CAD pack for the **AR-6S 6-DOF serial arm** (`130 mm` upper arm + `120 mm` forearm + `100 mm` wrist/gripper = `350 mm` reach, `100 g` design payload, shoulder axis at `Z = 88 mm` above desk).

- Master OpenSCAD source: [`ar6s_parametric.scad`](ar6s_parametric.scad)
- Print manifest: [`PRINT_MANIFEST.json`](PRINT_MANIFEST.json)

---

## 1. Recommended Slicer & Print Settings

All 8 `.stl` files are oriented flat on `Z = 0` for maximum interlayer strength along bending loads:

| Parameter | Recommended Value | Notes |
|---|---|---|
| **Layer Height** | `0.20 mm` | Crisp M2.5/M3 hole clearances and 608ZZ press-fit bores |
| **Perimeters / Walls** | `4 walls` (`1.6 mm`) | High rigidity around servo horn splines and clevis lugs |
| **Infill** | `25% Gyroid` | Isotropic stiffness for arm links without excess mass |
| **Material** | `PLA+` or `PETG` | PETG preferred near warm servo housings; PLA+ gives max stiffness |
| **Minimum Bed Size** | `220 × 220 mm` | Largest single footprint is `03_upper_arm_130mm.stl` (`162 × 34 mm`) |
| **Supports** | **Tree / Normal touching buildplate** only | Required only inside horizontal cheek cutouts on `02_turret_shoulder_yoke`, `05_wrist_clevis`, and front switch bore on `08_electronics_tray` |

### Printed Parts Summary

| File | Qty | BBox (mm) | Est. Mass | Est. Time |
|---|---:|---|---:|---:|
| `01_base_pedestal.stl` | 1 | `120.0 × 120.0 × 22.0` | `72.3 g` | `134 min` |
| `02_turret_shoulder_yoke.stl` | 1 | `76.0 × 76.0 × 86.0` | `47.8 g` | `117 min` |
| `03_upper_arm_130mm.stl` | 1 | `162.0 × 34.0 × 16.0` | `36.2 g` | `69 min` |
| `04_forearm_120mm.stl` | 1 | `150.0 × 30.0 × 14.0` | `25.9 g` | `51 min` |
| `05_wrist_clevis.stl` | 1 | `48.0 × 32.0 × 24.0` | `11.0 g` | `29 min` |
| `06_gripper_body.stl` | 1 | `64.0 × 42.0 × 16.0` | `21.7 g` | `44 min` |
| `07_gripper_jaw_pair.stl` | 1 | `68.0 × 48.0 × 10.0` | `14.1 g` | `28 min` |
| `08_electronics_tray.stl` | 1 | `136.0 × 96.0 × 18.0` | `60.3 g` | `112 min` |
| **Total** | **8 parts** | — | **`289.3 g`** | **`584 min` (~9.7 hr)** |

> Weigh your finished printed links (`03_upper_arm_130mm`, `04_forearm_120mm`, `05`–`07`) before final commissioning and re-verify shoulder torque margin against the DS3225 5 V stall rating (`24.5 kg·cm`).

---

## 2. Mechanical Hardware & Fasteners per Joint

| Joint / Module | Servo | Fasteners & Bearings |
|---|---|---|
| **Base / Desk Mount** | `DS3218 MG` (Ch 0) | 4× `M4 × 20` desk clamps/screws, 1× `608ZZ` bearing (`22×8×7 mm`) in pedestal collar, 1× `M8 × 35` bolt + locknut + thrust washers, optional 4× `M3 × 10` lazy-Susan bolts, 4× `M2.5 × 8` turret horn screws |
| **Shoulder** | `DS3225 MG` (Ch 1) | 4× `M3 × 12` servo flange screws + nylock nuts, 1× `608ZZ` idler bearing in opposite yoke cheek, 1× `25T` round aluminum servo horn, 4× `M2.5 × 12` horn bolts |
| **Elbow** | `DS3218 MG` (Ch 2) | 4× `M3 × 12` flange screws, 1× `25T` round aluminum servo horn, 4× `M2.5 × 12` horn bolts |
| **Wrist Pitch** | `MG996R` (Ch 3) | 4× `M3 × 12` flange screws in forearm bay, 2× `M2.5 × 10` horn bolts (`05_wrist_clevis` `-Y` cheek), 1× `M3 × 35` wrist pivot bolt + nylock nut (through opposite cheek) |
| **Wrist Roll** | `MG90D` (Ch 4) | 2× `M2.2 × 8` screws into `05_wrist_clevis` end block, 4× `M2.5 × 8` screws attaching `06_gripper_body` to MG90D roll horn |
| **Parallel Gripper** | `MG90D` (Ch 5) | 2× `M2.2 × 8` screws in `06_gripper_body`, 4× `M3 × 18` shoulder/pivot bolts + locknuts + thin nylon washers (for `07_gripper_jaw_pair` 4-bar linkage + drive link) |
| **Electronics Tray** | `UNO R4` + `PCA9685` | 8× `M3 × 8` standoffs/screws (`UNO R4` + `PCA9685` `55.9×19.1 mm`), 1× `10 A+ DC` panel toggle switch (`Ø12.2 mm` mount), `1000 µF 25 V` cap across `V+` / `GND` |

---

## 3. Servo Horn Centering at 90° (Mandatory Before Assembly)

**Never bolt servo horns onto links before centering every servo electrically.** Hobby servos have internal mechanical hard stops; assembling off-center causes immediate frame collisions and >2 A stalls on first pulse.

1. Keep the `5 V 10 A` servo supply **OFF** (E-stop toggle open). Connect USB-C to the UNO R4 and upload `firmware/arm_controller/arm_controller.ino`.
2. Verify common ground (`Arduino GND → PCA9685 GND`, `PSU − → PCA9685 GND`), confirm `Arduino 5V → PCA9685 VCC` ONLY, and verify `PSU +` goes **only** through the `10 A` E-stop switch to `PCA9685 V+`. Measure `5.0 V` polarity at the terminal block before plugging in any servo.
3. Connect **one unloaded servo at a time** (horn removed). Turn on the `10 A` V+ switch, open Serial Monitor at **115200 baud (newline)**, wait for `READY`, and send `H` (or `J,90,90,90,90,90,90`).
4. Power off `V+` once the spline settles at `90°`, then fit the horn at its nominal neutral orientation:
   - **Ch 0 (Base)**: `90°` points the yoke straight forward (`+X` work area).
   - **Ch 1 (Shoulder)**: `90°` corresponds to `60°` elevation (`30° + 60° = 90°` in `arm_controller` / `laptop_vision_bridge.py`) — align the upper arm accordingly (`90° - 30° = 60°` above horizontal) or align straight up at `120°` and verify `30° + elevation` matches.
   - **Ch 2 (Elbow)**: `90°` corresponds to `70°` bend (`20° + 70° = 90°`).
   - **Ch 3 (Wrist Pitch)**: `90°` aligns clevis straight in line with the forearm (`0°` relative pitch).
   - **Ch 4 (Wrist Roll)**: `90°` holds the gripper jaws horizontal.
   - **Ch 5 (Gripper)**: `90°` sets jaws half-open (`~15–20 mm` jaw gap); verify `40°..120°` never pinches the MG90D against the housing before tightening linkage screws.

---

## 4. Pre-Power Mechanical Verification Checklist

Before enabling the external `5 V 10 A` supply on the assembled arm:

1. **Free sweep test (power OFF):** Manually check that shoulder, elbow, wrist pitch, wrist roll, and parallel gripper jaws move smoothly without cable snagging or rubbing against cheek walls.
2. **Fastener & bearing check:** Confirm `608ZZ` bearings sit flush in `01_base_pedestal` (`Ø22.2 mm` bore) and `02_turret_shoulder_yoke` idler cheek (`Ø22.2 mm` bore) with zero axial binding on the `M8` / `M3` pivot bolts.
3. **Clamp the base:** Bolt or C-clamp `01_base_pedestal` (`4× Ø4.4 mm` M4 holes on `Ø106 mm` BCD) firmly to the bench before energizing.
4. **Measure shoulder axis height (`--shoulder-mm`):** Once bolted to the bench, measure the actual desk-to-shoulder shaft height (`nominal 88.0 mm`) and pass `--shoulder-mm 88` to `vision/laptop_vision_bridge.py`.
5. **Single-joint soft-limit calibration:** With the arm supported by hand and E-stop within immediate reach, energize one channel at a time and sweep slowly in `5°` increments to set `lowAngle[]` / `highAngle[]` in `arm_controller.ino` inside physical clearance. Cut the physical `10 A` V+ switch immediately if any servo buzzes, binds, or warms up.
