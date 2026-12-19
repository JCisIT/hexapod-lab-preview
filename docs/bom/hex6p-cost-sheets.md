# HEX-6P Cost Sheets — 6-DOF Rotary Stewart Platform

Prices checked **2026-12-16** in USD, before tax, shipping, and import fees. **`(?)`** marks variable, third-party, or estimated line items — re-verify live cart totals before ordering.

> **Companion files:** [`data/builds.json`](../../data/builds.json) · [`hex6p-bom.csv`](hex6p-bom.csv) · [`01-bom-arduino-electronics.md`](../research/01-bom-arduino-electronics.md) · [`02-vision-without-pi.md`](../research/02-vision-without-pi.md) · [`03-cad-repos-student-workflow.md`](../research/03-cad-repos-student-workflow.md)

---

## Tier Comparison Summary

| Tier | Badge | Max Motion Envelope | Actuation & Sensing | Full Kit Total | **Add-On If You Own AR-6S Electronics** | + OSU Club Print ($0/g) | + Own Spool ($0.024/g) | + OSU TekBots ($0.20/g) |
|---|---|---|---|---:|---:|---:|---:|---:|
| **Low — Budget Starter** | Low Cost | ±18° tilt, ±25° yaw, ±40 mm surge, ±35 mm heave | 6× matched MG996R, no IMU | **$126.41** `(?)` | **$53.93** `(?)` | $126.41 *(+$53.93 add-on)* | $133.37 *(+$60.89 add-on)* | $184.41 *(+$111.93 add-on)* |
| **Medium — Recommended Sweet Spot** | Best Value | ±25° tilt, ±35° yaw, ±55 mm surge, ±45 mm heave | 6× matched DS3218MG + BNO085 IMU + 25T Al horns | **$251.03** `(?)` | **$164.49** `(?)` *($134.99 w/o IMU)* | $251.03 *(+$164.49 add-on)* | $257.99 *(+$171.45 add-on)* | $309.03 *(+$222.49 add-on)* |
| **High — Pro / Research Grade** | Pro / Closed-Loop | ±30° tilt, ±40° yaw, ±60 mm surge, ±50 mm heave | 6× STS3215 30 kg·cm Bus + BNO085 IMU + HuskyLens + Laser Plates | **$357.38** `(?)` | **$288.38** `(?)` | **$357.38** *(plates cut via budget)* | **~$359** `(?)` *(horns only)* | **~$369** `(?)` *(horns only)* |

---

## Shared Electronics Add-On Breakdown ("Already Own AR-6S")

Because HEX-6P uses the same controller, PCA9685 PWM driver, external PSU, capacitor, jumpers, and E-stop switch as AR-6S, building AR-6S first cuts HEX-6P out-of-pocket electronics cost dramatically:

| Tier | Full Build Total | Reusable AR-6S Electronics | **Net Add-On Cost** | What You Actually Buy New for HEX-6P |
|---|---:|---:|---:|---|
| **Low** | $126.41 `(?)` | −$72.48 | **$53.93** `(?)` | 6× MG996R ($29.94), 12× Bambu M3 rod ends ($5.99), M3 rod + nuts ($9), M3 kit ($9) |
| **Medium** | $251.03 `(?)` | −$86.54 | **$164.49** `(?)` | 6× DS3218MG ($102.00), 12× rod ends ($5.99), M3 stainless rod + Al 25T horns ($18), BNO085 IMU ($29.50), M3 kit ($9) *(or **$134.99** without optional IMU)* |
| **High** | $357.38 `(?)` | −$69.00 | **$288.38** `(?)` | 6× STS3215 30 kg·cm ($139.98), BNO085 IMU ($29.50), ball links/turnbuckles ($28), laser plates ($45), HuskyLens ($36.90), stainless standoffs/hardware ($9) |

> **Important:** Do **not** pull mixed servos off the AR-6S arm to build HEX-6P. A Stewart platform needs **6 matched servos** of the same model and deadband for symmetric kinematics.

---

## 1. Low Tier — Budget Starter (`$126.41` Full / `$53.93` Add-On)

**Target Use:** First closed-form rotary Stewart IK experiments, G-code pose demos, and overhead `$0` laptop ball tracking without an onboard IMU.
**Honest Trade-Off:** MG996R clones carry noticeable gear backlash, and Bambu's M3 rod ends list ~20° articulation — verify full swing clearances in CAD before printing.

| Category | Part | Role | Qty | Unit | Line | Shared? | Source / Notes |
|---|---|---|---|---:|---:|:---:|---|
| Controller | Arduino UNO R4 Minima, ABX00080 (USB-C) | Closed-form IK & serial | 1 | $20.00 | $20.00 | Yes | [Arduino Store](https://store-usa.arduino.cc/products/uno-r4-minima) |
| Driver | Adafruit 16-ch 12-bit PWM Driver (PCA9685), #815 | 6-ch synchronized PWM | 1 | $14.95 | $14.95 | Yes | [Adafruit 815](https://www.adafruit.com/product/815) |
| Power | 6 V 10 A Switching PSU (5.5×2.5 mm plug) | Dedicated servo rail | 1 | $15.89 `(?)` | $15.89 `(?)` | Yes | [Amazon](https://www.amazon.com/dp/B07F5NJDYM) — check voltage; cut plug for 10 A leads |
| Power | SparkFun DC Barrel Jack to Screw Terminal (Female) | Optional 2.1 mm PSU entry | 1 | $3.75 | $3.75 | Yes | [SparkFun](https://www.sparkfun.com/dc-barrel-jack-adapter-female.html) |
| Power | 1000 µF 25 V Electrolytic Capacitor (Rubycon) | V+ transient decoupling | 1 | $6.99 `(?)` | $6.99 `(?)` | Yes | [Amazon](https://www.amazon.com/dp/B0F8C1VMT6) |
| Wiring | Female/Female Jumper Wires, #1951 | I2C & logic GND only | 1 | $1.95 | $1.95 | Yes | [Adafruit 1951](https://www.adafruit.com/product/1951) |
| Wiring | Female/Male Jumper Wires, #1954 | Header interconnects | 1 | $1.95 | $1.95 | Yes | [Adafruit 1954](https://www.adafruit.com/product/1954) |
| Safety | 10 A+ DC Inline E-Stop Cutoff Switch | Physical V+ cutoff | 1 | $7.00 `(?)` | $7.00 `(?)` | Yes | Generic switch — wire inline on PSU `(+)` |
| Actuators | MG996R Metal-Gear Standard Servos (matched 6×), SKU 15299 | 6 parallel leg actuators | 6 | $4.99 `(?)` | $29.94 `(?)` | No | [Waveshare](https://www.waveshare.com/MG996R-Servo.htm) *(Doc 01 §2.2)* |
| Linkage | Bambu Lab M3 Aluminum Rod End Ball Joints (12-pack) | 12 spherical joints (2/leg) | 1 | $5.99 | $5.99 | No | [Bambu Lab](https://us.store.bambulab.com/products/m3-aluminum-rod-end-ball-joint) *(~20° listed swing)* |
| Linkage | M3 Threaded Rod + Jam Nuts (6 equal push-rods) | 155 mm matched links | 1 | $9.00 `(?)` | $9.00 `(?)` | No | Generic hardware pack — cut all 6 rods identical length |
| Hardware | M3 Screw, Washer & Spacer Kit | Plate & clevis fasteners | 1 | $9.00 `(?)` | $9.00 `(?)` | No | Generic hardware pack |
| **Total** | **Shared Electronics (`$72.48`) + Platform Add-On (`$53.93`)** | | | | **$126.41** `(?)` | | *Excludes $0 Day-1 laptop vision & printed plastic* |

---

## 2. Medium Tier — Recommended Sweet Spot (`$251.03` Full / `$164.49` Add-On)

**Target Use:** Stiff, low-play ball-balancing PID platform and self-leveling demos with onboard **Adafruit BNO085 9-DOF IMU (#4754)** and clamping aluminum 25T servo horns.

| Category | Part | Role | Qty | Unit | Line | Shared? | Source / Notes |
|---|---|---|---|---:|---:|:---:|---|
| Controller | Arduino UNO R4 Minima, ABX00080 (USB-C) | Stewart IK & IMU PID | 1 | $20.00 | $20.00 | Yes | [Arduino Store](https://store-usa.arduino.cc/products/uno-r4-minima) |
| Driver | Adafruit 16-ch 12-bit PWM Driver (PCA9685), #815 | 6-ch synchronized PWM | 1 | $14.95 | $14.95 | Yes | [Adafruit 815](https://www.adafruit.com/product/815) |
| Power | Adafruit 5 V 10 A Switching PSU, #658 | Verified bench servo rail | 1 | $29.95 | $29.95 | Yes | [Adafruit 658](https://www.adafruit.com/product/658) |
| Power | SparkFun DC Barrel Jack to Screw Terminal (Female) | 5.5×2.1 mm PSU entry | 1 | $3.75 | $3.75 | Yes | [SparkFun](https://www.sparkfun.com/dc-barrel-jack-adapter-female.html) |
| Power | 1000 µF 25 V Electrolytic Capacitor (Rubycon) | V+ transient decoupling | 1 | $6.99 `(?)` | $6.99 `(?)` | Yes | [Amazon](https://www.amazon.com/dp/B0F8C1VMT6) |
| Wiring | Female/Female Jumper Wires, #1951 | I2C & logic GND only | 1 | $1.95 | $1.95 | Yes | [Adafruit 1951](https://www.adafruit.com/product/1951) |
| Wiring | Female/Male Jumper Wires, #1954 | Header interconnects | 1 | $1.95 | $1.95 | Yes | [Adafruit 1954](https://www.adafruit.com/product/1954) |
| Safety | 10 A+ DC Inline E-Stop Cutoff Switch | Physical V+ cutoff | 1 | $7.00 `(?)` | $7.00 `(?)` | Yes | Generic switch |
| Actuators | DSSERVO DS3218 MG 180° Digital Servos (matched 6×) | Stiff 18 kg·cm @ 5V legs | 6 | $17.00 `(?)` | $102.00 `(?)` | No | [AIFITLAB](https://aifitlab.com/products/dsservo-ds3218-mg-servo-motor) *(Doc 01 §2.2)* |
| Linkage | Bambu Lab M3 Aluminum Rod End Ball Joints (12-pack) | 12 spherical joints | 1 | $5.99 | $5.99 | No | [Bambu Lab](https://us.store.bambulab.com/products/m3-aluminum-rod-end-ball-joint) |
| Linkage | M3 Stainless Rod + 6× Clamping 25T Aluminum Horns | Zero-flex 25 mm lever arms | 1 | $18.00 `(?)` | $18.00 `(?)` | No | Generic hardware pack — prevents plastic spline slip |
| Sensors | Adafruit 9-DOF Orientation IMU (BNO085), #4754 | Self-leveling I2C quaternion | 1 | $29.50 | $29.50 | No | [Adafruit 4754](https://www.adafruit.com/product/4754) *(Doc 01 §2.2)* |
| Hardware | M3 Stainless Fastener & Nylon Locknut Kit | Plate & clevis assembly | 1 | $9.00 `(?)` | $9.00 `(?)` | No | Generic hardware pack |
| **Total** | **Shared Electronics (`$86.54`) + Platform Add-On (`$164.49`)** | | | | **$251.03** `(?)` | | *Without optional BNO085 IMU: $221.53 full / $134.99 add-on* |

---

## 3. High Tier — Pro / Research Grade (`$357.38` Full / `$288.38` Add-On)

**Target Use:** Standalone untethered ball-balancing and research-grade 6-DOF motion platform with closed-loop 12-bit bus servos, laser-cut rigid plates, wide-swing turnbuckles, BNO085 IMU, and onboard **DFRobot HuskyLens K210** vision.

| Category | Part | Role | Qty | Unit | Line | Shared? | Source / Notes |
|---|---|---|---|---:|---:|:---:|---|
| Controller | ESP32-S3 Controller + Serial Servo Bus Adapter | Fast Stewart IK + 1 Mbps bus | 1 | $25.00 `(?)` | $25.00 `(?)` | Yes | Reusable with AR-6S High |
| Power | Mean Well LRS-100-5 (or LRS-100-12) 100W Enclosed PSU | High-headroom regulated PSU | 1 | $28.00 `(?)` | $28.00 `(?)` | Yes | Match voltage to selected STS3215 variant |
| Safety | Fused Power Distribution Strip + 10 A DC E-Stop | Per-branch fuse + hard cutoff | 1 | $16.00 `(?)` | $16.00 `(?)` | Yes | Reusable with AR-6S High; ≥18 AWG leads |
| Hardware | Stainless Hardware & Standoff Kit | Plate & servo standoffs | 1 | $9.00 `(?)` | $9.00 `(?)` | No | Completes ~$25 `(?)` distribution/E-stop/stainless allowance |
| Actuators | Feetech STS3215 Serial Bus Servos (30 kg·cm, 12-bit) | Closed-loop leg feedback | 6 | $23.33 `(?)` | $139.98 `(?)` | No | ~$140 `(?)` standalone 30 kg·cm retail (SO-101 7.4V BOM $13.89/ea; DS3225MG alt $155.16 `(?)`) |
| Sensors | Adafruit 9-DOF Orientation IMU (BNO085), #4754 | High-rate quaternion feedback | 1 | $29.50 | $29.50 | No | [Adafruit 4754](https://www.adafruit.com/product/4754) |
| Linkage | High-Articulation M3/M4 Ball Links & Turnbuckles (6×) | Wide-swing (≥30°) matched rods | 1 | $28.00 `(?)` | $28.00 `(?)` | No | Prevents binding at ±30° tilt / ±40° yaw extremes |
| Structure | Laser-Cut 5 mm Acrylic / Aluminum Base & Top Plates | Zero-flex structural plates | 1 | $45.00 `(?)` | $45.00 `(?)` | No | [OSU TekBots](https://eecs.engineering.oregonstate.edu/education/tekbotSuite/tekbot/pages/info.php) cuts 5 mm acrylic up to 290×220 mm |
| Vision | DFRobot Gravity: HuskyLens AI Vision (K210, SEN0305) | Untethered 25–30 FPS ball tracking | 1 | $36.90 `(?)` | $36.90 `(?)` | No | [DFRobot](https://www.dfrobot.com/product-1922.html) *(Doc 02: $34.90–$38.40 `(?)`)* |
| **Total** | **Shared Electronics (`$69.00`) + Platform Add-On (`$288.38`)** | | | | **$357.38** `(?)` | | *Zero laptop needed for live ball balancing* |

---

## Print Cost Matrix (`468.7 g` Manifest PLA+/PETG)

Full 3D-printed structure (32 parts across 6 STL files) measures **`468.7 g`** ([`cad/hex6p/PRINT_MANIFEST.json`](../../cad/hex6p/PRINT_MANIFEST.json)):

| Print Option | Rate ($/g) | Print Cost (468.7 g) | Low Full / Add-On | Medium Full / Add-On | High Note *(155.4 g w/ Laser Plates)* |
|---|---:|---:|---:|---:|---|
| **OSU 3D Printing Club** | **$0.000** | **$0.00** | **$126.41 / $53.93** `(?)` | **$251.03 / $164.49** `(?)` | **$357.38** *(+$288.38 add-on; [3DPC](https://groups.engr.oregonstate.edu/3dpc/home))* |
| **Personal PLA+/PETG Spool** | **$0.024** | **$11.25** | **$137.66 / $65.18** `(?)` | **$262.28 / $175.74** `(?)` | **$361.11** `(?)` *(+$3.73 for 155.4 g brackets/horns/spacers/feet)* |
| **OSU TekBots Shop (KEC 1110)** | **$0.200** | **$93.74** | **$220.15 / $147.67** `(?)` | **$344.77 / $258.23** `(?)` | **$388.46** `(?)` *(+$31.08 for 155.4 g small parts; verified [$0.20/g](https://eecs.engineering.oregonstate.edu/education/tekbotSuite/tekbot/pages/info.php))* |

---

## Torque, Kinematics & Safety Notes

### Torque & Mechanical Caveats
- **Static leg torque:** A `1 kg` top plate + payload split evenly across 6 legs on a `25 mm` (`2.5 cm`) horn requires only **`0.42 kg·cm`** per servo ideally (`1.0 / 6 × 2.5`). Steep rod angles, dynamic acceleration, and off-center loads multiply that several-fold — still well inside an MG996R (`9.4 kg·cm`), while **DS3218MG** (`18.0 kg·cm @ 5V`) buys tighter deadband and stiffness for PID ball balancing.
- **Mirrored servo signs:** Servos sit in 3 mirrored pairs around the base (`pairOffsetDeg = 18°`). Half of the channels require inverted sign mapping in firmware; verify each servo horn individually with small ±5° test moves before attaching push-rods.
- **Ball-joint articulation limit:** Bambu Lab M3 aluminum rod ends list **~20°** angular swing. Check full `±25°` / `±30°` tilt + `±40°` yaw poses in CAD (`cad/hex6p/hex6p_parametric.scad`) and upgrade to wide-swing RC ball links (High tier) if any pose approaches mechanical bind.
- **Reachability guard:** In rotary Stewart IK (`L = |l|² − (s² − a²)`), reject any pose where `|L| > sqrt(M² + N²)` before sending commands so servos never drive into dead-center singularities.

### Critical Safety Rules
1. **Never power servos from the Arduino 5V pin** — use the dedicated 5V–6V 10 A external supply to PCA9685 `V+` only, with **common ground** (`Arduino GND → PCA9685 GND`, `PSU (−) → PCA9685 GND`) and never bridge `VCC` and `V+`.
2. **Measure PSU voltage and polarity first** (especially on the generic 6V 10A PSU with 5.5×2.5 mm plug), and never exceed 6.8 V on standard hobby servos.
3. **Wire a ≥10 A DC E-stop cutoff switch inline on `V+`** and solder a **1000 µF 25 V capacitor** across `V+` and `GND` (stripe to `GND`).
4. **Use `≥18 AWG` PSU leads** and test unloaded with all 6 push-rods disconnected first, centering every servo at 90° before tightening horns.
