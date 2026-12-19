# AR-6S Cost Sheets — 6-DOF Serial Robotic Arm (5 Axes + Parallel Gripper)

Prices checked **2026-12-16** in USD, before tax, shipping, and import fees. **`(?)`** marks variable, third-party, or estimated line items — re-verify live cart totals before ordering.

> **Companion files:** [`data/builds.json`](../../data/builds.json) · [`ar6s-bom.csv`](ar6s-bom.csv) · [`01-bom-arduino-electronics.md`](../research/01-bom-arduino-electronics.md) · [`02-vision-without-pi.md`](../research/02-vision-without-pi.md)

---

## Tier Comparison Summary

| Tier | Badge | Reach / Payload | Actuation | Vision | Hardware + Electronics | OSU Club Print ($0/g) | Own Spool ($0.024/g) | OSU TekBots ($0.20/g) |
|---|---|---|---|---|---|---|---|---|
| **Low — Budget Starter** | Low Cost | **280 mm / 50 g** *(derated)* | 3× MG996R + 3× MG90S-class | $0 Day-1 Laptop + Webcam | **$116.95** `(?)` | **$116.95** `(?)` | **$123.67** `(?)` | **$172.95** `(?)` |
| **Medium — Recommended Sweet Spot** | Best Value | **350 mm / 100 g** | DS3225MG + 2× DS3218MG + MG996R + 2× MG90D | $0 Day-1 Laptop + Webcam | **$192.29** `(?)` *($164.29 cart + $28 hardware)* | **$192.29** `(?)` | **$199.01** `(?)` | **$248.29** `(?)` |
| **High — Pro / Research Grade** | Pro / Closed-Loop | **380 mm / 250 g** | 6× Feetech STS3215 Bus Servos + Pololu #3551 | XIAO ESP32S3 Sense (wrist/head) | **$226.19** `(?)` | **$226.19** `(?)` | **$232.91** `(?)` | **$282.19** `(?)` |

*Core reusable electronics shared with HEX-6P: **$72.48** (Low), **$86.54** (Medium), **$69.00** (High).*

---

## 1. Low Tier — Budget Starter (`$116.95`)

**Target Use:** Tightest-budget first-weekend kinematics, serial protocol bring-up, and light desk pick-and-place.
**Honest Trade-Off:** Arm geometry MUST be derated to **280 mm reach / 50 g payload** so MG996R shoulder torque maintains a safe **≥1.95×** static margin at 4.8–5V (see [Torque & Safety Notes](#torque-sizing--why-350-mm--100-g-exceeds-mg996r)).

| Category | Part | Role | Qty | Unit | Line | Shared? | Source / Notes |
|---|---|---|---|---:|---:|:---:|---|
| Controller | Arduino UNO R4 Minima, ABX00080 (USB-C) | Kinematics & USB serial | 1 | $20.00 | $20.00 | Yes | [Arduino Store](https://store-usa.arduino.cc/products/uno-r4-minima) |
| Driver | Adafruit 16-ch 12-bit PWM Driver (PCA9685), #815 | I2C 50 Hz servo PWM (`0x40`) | 1 | $14.95 | $14.95 | Yes | [Adafruit 815](https://www.adafruit.com/product/815) |
| Power | 6 V 10 A Switching PSU (5.5×2.5 mm plug) | Dedicated servo rail | 1 | $15.89 `(?)` | $15.89 `(?)` | Yes | [Amazon](https://www.amazon.com/dp/B07F5NJDYM) — verify voltage/polarity; trim plug to clamp bare leads |
| Power | DC Barrel Jack to Screw Terminal (Female) | Optional 2.1 mm PSU entry | 1 | $3.75 | $3.75 | Yes | [SparkFun](https://www.sparkfun.com/dc-barrel-jack-adapter-female.html) — ~5 A typical rating |
| Power | 1000 µF 25 V Electrolytic Capacitor (Rubycon) | V+ transient decoupling | 1 | $6.99 `(?)` | $6.99 `(?)` | Yes | [Amazon](https://www.amazon.com/dp/B0F8C1VMT6) — stripe to GND |
| Wiring | Female/Female Jumper Wires, #1951 | I2C & logic GND only | 1 | $1.95 | $1.95 | Yes | [Adafruit 1951](https://www.adafruit.com/product/1951) |
| Wiring | Female/Male Jumper Wires, #1954 | Header interconnects | 1 | $1.95 | $1.95 | Yes | [Adafruit 1954](https://www.adafruit.com/product/1954) |
| Safety | 10 A+ DC Inline E-Stop Cutoff Switch | Physical V+ rail disconnect | 1 | $7.00 `(?)` | $7.00 `(?)` | Yes | Generic switch — wire inline on PSU `(+)` with ≥18 AWG |
| Actuators | MG996R Metal-Gear Standard Servo, SKU 15299 | Base, shoulder & elbow (9.4 kg·cm @ 4.8V) | 3 | $4.99 `(?)` | $14.97 `(?)` | No | [Waveshare](https://www.waveshare.com/MG996R-Servo.htm) |
| Actuators | MG90S-Class Micro Metal-Gear Servo (9g/13g) | Wrist pitch, wrist roll & gripper (1.8 kg·cm) | 3 | $3.50 `(?)` | $10.50 `(?)` | No | Generic (~€3 class); step up to Adafruit #1143 ($9.95) if clones bind |
| Hardware | M3 / M4 Screw & Locknut Assortment | Link & horn mounting | 1 | $9.00 `(?)` | $9.00 `(?)` | No | Generic hardware pack |
| Hardware | Base Bearing (608ZZ / Lazy Susan) + Servo Extensions | Base load support & wire reach | 1 | $10.00 `(?)` | $10.00 `(?)` | No | Generic hardware pack — keeps arm tipping load off servo shaft |
| **Subtotal** | **Shared Electronics (`$72.48`) + Arm-Specific (`$44.47`)** | | | | **$116.95** `(?)` | | *Excludes $0 Day-1 laptop vision & printed plastic* |

---

## 2. Medium Tier — Recommended Sweet Spot (`$192.29`)

**Target Use:** Taedyn's recommended Day-1 bench arm — full **350 mm reach / 100 g payload** with a **2.41×** shoulder safety factor at 5 V, verified **$164.29** `(?)` research cart, **$0** laptop ArUco/YOLOv8n vision, and reusable electronics for HEX-6P.

| Category | Part | Role | Qty | Unit | Line | Shared? | Source / Notes |
|---|---|---|---|---:|---:|:---:|---|
| Controller | Arduino UNO R4 Minima, ABX00080 (USB-C) | Kinematics & USB serial | 1 | $20.00 | $20.00 | Yes | [Arduino Store](https://store-usa.arduino.cc/products/uno-r4-minima) *(Doc 01 row 1)* |
| Driver | Adafruit 16-ch 12-bit PWM Driver (PCA9685), #815 | I2C 50 Hz servo PWM (`0x40`) | 1 | $14.95 | $14.95 | Yes | [Adafruit 815](https://www.adafruit.com/product/815) *(Doc 01 row 2)* |
| Power | Adafruit 5 V 10 A Switching PSU, #658 | Verified bench servo rail | 1 | $29.95 | $29.95 | Yes | [Adafruit 658](https://www.adafruit.com/product/658) *(Doc 01 row 3)* |
| Power | SparkFun DC Barrel Jack to Screw Terminal (Female) | 5.5×2.1 mm power entry | 1 | $3.75 | $3.75 | Yes | [SparkFun](https://www.sparkfun.com/dc-barrel-jack-adapter-female.html) *(Doc 01 row 4)* |
| Power | 1000 µF 25 V Electrolytic Capacitor (Rubycon) | V+ transient decoupling | 1 | $6.99 `(?)` | $6.99 `(?)` | Yes | [Amazon](https://www.amazon.com/dp/B0F8C1VMT6) *(Doc 01 row 5)* |
| Actuators | DSServo DS3225MG 180° Digital Servo | **Shoulder** (24.5 kg·cm @ 5V, **2.41×**) | 1 | $25.86 `(?)` | $25.86 `(?)` | No | [RCDrone](https://rcdrone.top/products/ds3225mg-digital-servo) *(Doc 01 row 6; ships from China)* |
| Actuators | DSSERVO DS3218 MG 180° Digital Servo | **Base + Elbow** (18.0 kg·cm @ 5V, **3.7×**) | 2 | $17.00 `(?)` | $34.00 `(?)` | No | [AIFITLAB](https://aifitlab.com/products/dsservo-ds3218-mg-servo-motor) *(Doc 01 row 7; ships from HK)* |
| Actuators | MG996R Metal-Gear Servo, SKU 15299 | **Wrist pitch** (9.4 kg·cm @ 4.8V, **6.2×**) | 1 | $4.99 `(?)` | $4.99 `(?)` | No | [Waveshare](https://www.waveshare.com/MG996R-Servo.htm) *(Doc 01 row 8)* |
| Actuators | MG90D Metal-Gear Micro Servo, #1143 | **Wrist roll + Gripper** | 2 | $9.95 | $19.90 | No | [Adafruit 1143](https://www.adafruit.com/product/1143) *(Doc 01 row 9)* |
| Wiring | Female/Female Jumper Wires, #1951 | I2C & logic GND only | 1 | $1.95 | $1.95 | Yes | [Adafruit 1951](https://www.adafruit.com/product/1951) *(Doc 01 row 10)* |
| Wiring | Female/Male Jumper Wires, #1954 | Header interconnects | 1 | $1.95 | $1.95 | Yes | [Adafruit 1954](https://www.adafruit.com/product/1954) *(Doc 01 row 11)* |
| **Core Cart** | **Doc 01 §1.1 Verified Electronics Subtotal (Rows 1–11)** | | | | **$164.29** `(?)` | | *Exact match to Doc 01 §1.1* |
| Safety | 10 A+ DC Inline E-Stop Cutoff Switch | Physical V+ rail disconnect | 1 | $7.00 `(?)` | $7.00 `(?)` | Yes | Generic switch (+$28 hardware group) |
| Hardware | M3 / M4 Stainless Screw, Washer & Locknut Kit | Frame & horn fasteners | 1 | $9.00 `(?)` | $9.00 `(?)` | No | Generic hardware pack (+$28 hardware group) |
| Hardware | Lazy-Susan / 608ZZ Base Bearing + Servo Extensions | Base radial load + 3× leads | 1 | $12.00 `(?)` | $12.00 `(?)` | No | Generic hardware pack (+$28 hardware group) |
| **Total** | **Shared Electronics (`$86.54`) + Arm-Specific (`$105.75`)** | | | | **$192.29** `(?)` | | *Optional Pololu Micro Gripper #3551 replaces 1× MG90D for +$20.00 net* |

---

## 3. High Tier — Pro / Research Grade (`$226.19`)

**Target Use:** Closed-loop 12-bit encoder feedback, LeRobot / SO-101 portfolio compatibility, true parallel-jaw feedback gripper, and wrist-mounted TinyML/Wi-Fi vision for **380 mm / 250 g** manipulation.

| Category | Part | Role | Qty | Unit | Line | Shared? | Source / Notes |
|---|---|---|---|---:|---:|:---:|---|
| Controller | ESP32-S3 Controller + Feetech Serial Servo Bus Adapter | 1 Mbps UART bus & telemetry | 1 | $25.00 `(?)` | $25.00 `(?)` | Yes | SO-101 / LeRobot compatible half-duplex bus bridge |
| Power | Mean Well LRS-100-5 (or LRS-100-12) 100W Enclosed PSU | Industrial servo rail | 1 | $28.00 `(?)` | $28.00 `(?)` | Yes | Match 5V/7.4V vs 12V to selected STS3215 variant |
| Safety | Fused Power Distribution Strip + 10 A DC E-Stop | Per-branch fusing & hard cutoff | 1 | $16.00 `(?)` | $16.00 `(?)` | Yes | 18 AWG+ leads; prevents single-PCB trace heating |
| Actuators | Feetech STS3215 Serial Bus Servos (SO-101 Ecosystem) | Closed-loop 12-bit encoder axes | 6 | $13.89 `(?)` | $83.34 `(?)` | No | [SO-ARM100](https://github.com/TheRobotStudio/SO-ARM100) *(Doc 03 US price; 12V 30 kg·cm retail ~$22–$24/ea)* |
| End Effector | Pololu Micro Gripper Kit w/ Feedback Servo, #3551 | True parallel jaws (32 mm) | 1 | $29.95 | $29.95 | No | [Pololu 3551](https://www.pololu.com/product/3551) *(Doc 01 verified)* |
| Vision | Seeed Studio XIAO ESP32S3 Sense (Wrist Camera) | Eye-in-hand TinyML or Wi-Fi video | 1 | $19.90 `(?)` | $19.90 `(?)` | No | [Seeed Studio](https://www.seeedstudio.com/Seeed-Studio-XIAO-ESP32S3-Sense-p-5639.html) *(Alt: HuskyLens ~$36.90 `(?)`)* |
| Hardware | M3/M4 Brass Heat-Set Inserts, Bearings & Stainless Kit | Rigid zero-slop joints | 1 | $24.00 `(?)` | $24.00 `(?)` | No | Generic brass inserts + 608ZZ/flanged bearings + stainless screws |
| **Total** | **Shared Electronics (`$69.00`) + Arm-Specific (`$157.19`)** | | | | **$226.19** `(?)` | | *SO-101 follower kit alone is $121.94 US before gripper/vision/inserts* |

---

## Print Cost Matrix (`289.3 g` Manifest PLA+/PETG)

Printed part mass is **`289.3 g`** across 8 watertight STL files ([`cad/ar6s/PRINT_MANIFEST.json`](../../cad/ar6s/PRINT_MANIFEST.json)). Actual cost depends on where Taedyn prints at OSU:

| Print Option | Rate ($/g) | Print Cost (289.3 g) | Low Total | Medium Total | High Total | Notes |
|---|---:|---:|---:|---:|---:|---|
| **OSU 3D Printing Club** | **$0.000** | **$0.00** | **$116.95** `(?)` | **$192.29** `(?)` | **$226.19** `(?)` | Free filament & print time for CoE club members ([3DPC](https://groups.engr.oregonstate.edu/3dpc/home)) |
| **Personal PLA+/PETG Spool** | **$0.024** | **$6.94** | **$123.89** `(?)` | **$199.23** `(?)` | **$233.13** `(?)` | Assumes ~$24/kg spool |
| **OSU TekBots Shop (KEC 1110)** | **$0.200** | **$57.86** | **$174.81** `(?)` | **$250.15** `(?)` | **$284.05** `(?)` | Verified OSU EECS rate ([TekBots FAQ](https://eecs.engineering.oregonstate.edu/education/tekbotSuite/tekbot/pages/info.php)) |

---

## Torque Sizing & Why 350 mm / 100 g Exceeds MG996R

Worst-case static gravity load occurs with the arm stretched horizontally straight out (`T_joint = Payload × d_payload + Σ m_i × d_i`), requiring **`Servo Stall Torque ≥ 2.0 × T_joint`**:

| Design Point | Shoulder Static Load | MG996R @ 4.8V (9.4 kg·cm) | DS3218 @ 5V (18.0 kg·cm) | DS3225 @ 5V (24.5 kg·cm) | Verdict |
|---|---:|---:|---:|---:|---|
| **Low Derated: 280 mm / 50 g** *(3× MG996R + 3× Micro)* | **~4.81 kg·cm** | **1.95×** *(2.29× @ 6V)* | 3.74× | 5.09× | **Pass** — safe Low-tier envelope |
| **Medium Full: 350 mm / 100 g** *(Doc 01 §1.4)* | **10.17 kg·cm** | **0.92× (FAILS)** | 1.77× *(borderline)* | **2.41× (PASS)** | **Must use DS3225MG shoulder** |
| Stretched: 400 mm / 200 g | 15.72 kg·cm | 0.60× (FAILS) | 1.14× (FAILS) | 1.56× (FAILS) | Requires STS3215 / dual shoulder |

### Why MG996R Cannot Run 350 mm / 100 g at 5V
1. At 350 mm / 100 g, the arm links, elbow servo (60 g), wrist servos, gripper, and 100 g payload create **10.17 kg·cm** of static gravity torque at the shoulder.
2. An MG996R produces **9.4 kg·cm @ 4.8V** — *less* than the 10.17 kg·cm holding load (`0.92×` margin), so the arm sags immediately, stalls continuously, overheats, and can strip its gears.
3. Even a DS3218 (`18.0 kg·cm @ 5V`) yields only **1.77×** margin at 350 mm / 100 g, below the 2.0× design rule. Stepping up to **DS3225MG** (`24.5 kg·cm @ 5V`) delivers **2.41×** margin cleanly.
4. For the Low tier to safely use MG996Rs, the links are shortened to **280 mm total reach**, wrist/gripper use lightweight **13.4 g micro servos**, and payload is capped at **50 g**, bringing shoulder load down to **~4.81 kg·cm** (**1.95×** @ 4.8V / **2.29×** @ 6V).

---

## Critical Safety Rules

1. **NEVER power servos from the Arduino 5V pin.** Six servos can pull >10 A (`MG996R` stalls up to 2.5 A); UNO R3's USB polyfuse trips at ~500 mA. Always feed PCA9685 `V+` exclusively from the external 5V–6V PSU.
2. **Common ground required; never bridge `VCC` and `V+`.** Arduino `GND` → PCA9685 `GND` header; PSU `(−)` → PCA9685 `GND` screw terminal. Keep Arduino `5V` on `VCC` only and PSU `(+)` on `V+` only. Servo return current must travel through thick `≥18 AWG` PSU leads, never thin Arduino jumpers.
3. **Measure PSU voltage & polarity with a multimeter first.** Do not exceed 6.8 V on hobby servos. On the Amazon 6V 10A PSU, check polarity and cut the 5.5×2.5 mm plug to clamp bare leads directly into terminals if adapter contact is loose.
4. **Wire a ≥10 A DC E-stop switch inline on `V+`.** Software `S` commands or unplugging USB do not release digital servo holding torque.
5. **Respect connector ratings & fit the 1000 µF 25 V capacitor.** Small barrel jacks often rate near 5 A `(?)` and PCA9685 #815 has no published `V+` trace limit `(?)`; feed heavy joints via a fused terminal strip if wires or PCB traces warm up.
6. **Test one unlinked servo at a time.** Center horns at 90°, narrow `US_MIN`/`US_MAX` and `LO`/`HI` soft limits, clamp the base, and keep fingers clear.
