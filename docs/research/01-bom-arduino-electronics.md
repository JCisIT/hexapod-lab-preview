# Arduino robot arm: BOM, electronics and motion protocol

Prices checked 2026-12-16, in USD, before shipping, tax and import fees. `(?)` means variable, third-party or unconfirmed. Re-check the cart before ordering.

## Summary

- **Build Path A first** (6-DOF serial arm). Recommended cart: **about $164**. Realistic range: **about $146–$184**.
- **Design limit: 350 mm reach, 100 g payload.** A 400 mm arm with 200 g does not meet a 2× torque margin with one servo at the shoulder.
- **Path B** (Stewart platform) reuses the controller, driver, power supply and code. It adds about $36–$108 plus printed parts.
- Servos get their own power supply. Never the Arduino 5V pin.

---

## 1. Path A: 6-DOF serial arm

### 1.1 Recommended cart

| # | Part | Qty | Unit | Line | Source |
|---|------|-----|------|------|--------|
| 1 | Arduino UNO R4 Minima, ABX00080 (USB-C) | 1 | $20.00 | $20.00 | [Arduino US store](https://store-usa.arduino.cc/products/uno-r4-minima) |
| 2 | Adafruit 16-ch 12-bit PWM/servo driver (PCA9685), #815 | 1 | $14.95 | $14.95 | [Adafruit 815](https://www.adafruit.com/product/815) |
| 3 | 5 V 10 A switching supply, 2.1 mm plug, #658 | 1 | $29.95 | $29.95 | [Adafruit 658](https://www.adafruit.com/product/658) |
| 4 | DC barrel jack to screw terminal, female | 1 | $3.75 | $3.75 | [SparkFun](https://www.sparkfun.com/dc-barrel-jack-adapter-female.html) |
| 5 | 1000 µF 25 V electrolytic capacitor (Rubycon listing) | 1 | $6.99 (?) | $6.99 | [Amazon](https://www.amazon.com/dp/B0F8C1VMT6) |
| 6 | **Shoulder:** DSServo DS3225MG, 180° | 1 | $25.86 (?) | $25.86 | [RCDrone](https://rcdrone.top/products/ds3225mg-digital-servo) (ships from China) |
| 7 | **Base + elbow:** DSSERVO DS3218 MG, 180° | 2 | $17.00 (?) | $34.00 | [AIFITLAB](https://aifitlab.com/products/dsservo-ds3218-mg-servo-motor) (ships from Hong Kong) |
| 8 | **Wrist pitch:** MG996R, SKU 15299 | 1 | $4.99 (?) | $4.99 | [Waveshare](https://www.waveshare.com/MG996R-Servo.htm) |
| 9 | **Wrist roll + gripper:** MG90D metal-gear micro, #1143 | 2 | $9.95 | $19.90 | [Adafruit 1143](https://www.adafruit.com/product/1143) |
| 10 | Female/female jumpers, #1951 | 1 | $1.95 | $1.95 | [Adafruit 1951](https://www.adafruit.com/product/1951) |
| 11 | Female/male jumpers, #1954 | 1 | $1.95 | $1.95 | [Adafruit 1954](https://www.adafruit.com/product/1954) |
| | **Total** | | | **$164.29** | |

The gripper body is 3D-printed (parallel-jaw design driven by one of the MG90Ds).

Adafruit lists the MG90D as turning only about 90° on standard 1–2 ms pulses, more with wider ones. Design the wrist roll for limited travel, or use a second MG996R there.

**Not included:** filament, M3/M4 screws, a base bearing (lazy Susan), servo extension leads, a USB-C cable, an inline power switch, and a multimeter.

### 1.2 Options and substitutions

| Option | Price | Notes |
|--------|-------|-------|
| [UNO R3, A000066](https://store-usa.arduino.cc/products/arduino-uno-rev3) instead of R4 | $27.60 | Most tutorials use it. Needs a [USB A-B cable](https://www.adafruit.com/product/62) ($3.95). |
| [Mega 2560 Rev3, A000067](https://store-usa.arduino.cc/products/arduino-mega-2560-rev3) | $49.90 | Only if more serial ports or pins are needed. SDA = 20, SCL = 21. |
| [Pololu micro gripper kit with feedback servo, #3551](https://www.pololu.com/product/3551) | $29.95 | True parallel jaws, 32 mm range, servo included. Replaces one MG90D (total $184.29). |
| [ServoCity parallel gripper, servo included](https://www.servocity.com/servo-driven-parallel-gripper-kit-servo-included/) | $34.99 | Larger alternative. Re-run the torque math with its real weight. |
| [ANNIMOS DS3218 4-pack, 270°](https://www.amazon.com/dp/B07WYQ9P3F) | $49.36 (?) | US fulfilment. It is the **270°** version, so change the firmware angle mapping. |
| [6 V 10 A adapter](https://www.amazon.com/dp/B07F5NJDYM) | $15.89 (?) | More torque, but unknown brand and a 5.5 × **2.5** mm plug. Measure the output before connecting. |
| [Pololu 6 V 11 A regulator D42V110F6](https://www.pololu.com/product/5673) | $69.95 | For battery power later. Stock was rationed. |
| [Adafruit barrel adapter #368](https://www.adafruit.com/product/368) | $2.00 | Same job as row 4. Out of stock when checked. |

**Cheapest version (about $146):** use a DS3218 at the shoulder and three MG996R for wrist and gripper. At 5 V the shoulder margin is only 1.77× (see 1.4), so shorten the arm or cut payload, and resize the gripper for a standard-size servo.

### 1.3 Servo data used

| Servo | Stall torque | Stall current | Weight | Source |
|-------|--------------|---------------|--------|--------|
| DS3218 | 18 kg·cm @ 5 V, 21.5 @ 6.8 V | 1.8 A @ 5 V, 2.2 A @ 6.8 V | 60 g | [datasheet copy](https://etechrobot.com/wp-content/uploads/2024/07/DS-3218-Servo-Motor-High-Torque-20Kg-Datasheet.pdf) |
| DS3225 | 24.5 kg·cm @ 5 V, 28 @ 6.8 V | 2.1 A @ 5 V, 2.9 A @ 6.8 V | 60 g | [datasheet](https://cdn.shopify.com/s/files/1/0331/9994/7908/files/DS3225datasheet.pdf) |
| MG996R | 9.4 kg·cm @ 4.8 V, 11 @ 6 V | 1.4 A to 2.5 A (sources disagree) | 55 g | [TowerPro](https://towerpro.com.tw/product/mg996r/), [datasheet copy](https://people.ece.cornell.edu/land/courses/ece4760/FinalProjects/f2017/kmv48_rp625/kmv48_rp625/kmv48_rp625/MG996RTowerPro.pdf) |
| MG90S (reference) | 1.8 kg·cm @ 4.8 V, 2.2 higher | not published (?) | 13.4 g | [TowerPro](https://towerpro.com.tw/product/mg90s-3/) |

- The MG90D's torque and weight were not separately verified (?). The MG90S figures are used as a stand-in.
- "20 kg" and "25 kg" servo names are the **high-voltage** figures. At 5 V they deliver less.
- Listings for these servos conflict, and clones are common. Test each one: hang a known weight on a measured horn length before building around it.

### 1.4 Static torque sizing

Worst case is the arm held straight out, horizontal:

```
T_joint (kg·cm) = Payload(kg) × d_payload(cm) + Σ [ m_i(kg) × d_i(cm) ]
Required servo stall torque  >=  2.0 × T_joint
```

`m_i` is each link, servo and gripper beyond the joint. `d_i` is the horizontal distance from the joint to that mass's centre.

**Recommended design: 130 mm upper arm + 120 mm forearm + 100 mm hand = 350 mm, 100 g payload.** Link masses are estimates (?) until printed parts are weighed.

| Mass beyond the shoulder | kg | cm | kg·cm |
|---|---|---|---|
| Upper-arm link (PLA/PETG + hardware) (?) | 0.080 | 6.5 | 0.52 |
| Elbow servo (DS3218) | 0.060 | 13 | 0.78 |
| Forearm link (?) | 0.060 | 19 | 1.14 |
| Wrist pitch servo (MG996R) | 0.055 | 25 | 1.38 |
| Wrist roll servo (micro) | 0.0134 | 28 | 0.38 |
| Gripper assembly with servo (?) | 0.080 | 31 | 2.48 |
| Payload | 0.100 | 35 | 3.50 |
| **Shoulder total** | | | **10.17** |
| **Required (2×)** | | | **20.3** |

| Joint (350 mm, 100 g) | Load | Servo | Margin at 5 V |
|---|---|---|---|
| Shoulder | 10.17 kg·cm | DS3225 (24.5) | **2.4×** |
| Elbow | 4.86 kg·cm | DS3218 (18) | **3.7×** |
| Wrist pitch | 1.52 kg·cm | MG996R (9.4 at 4.8 V) | **6.2×** |

**Shoulder margin if you stretch the design:**

| Reach / payload | Shoulder load | DS3218 5 V / 6.8 V | DS3225 5 V / 6.8 V |
|---|---|---|---|
| 350 mm / 100 g | 10.17 | 1.77 / 2.11 | **2.41 / 2.75** |
| 350 mm / 200 g | 13.67 | 1.32 / 1.57 | 1.79 / 2.05 |
| 400 mm / 100 g | 11.72 | 1.54 / 1.83 | 2.09 / 2.39 |
| 400 mm / 200 g | 15.72 | 1.14 / 1.37 | 1.56 / 1.78 |

For more reach or payload, pick one: two mirrored shoulder servos, a counterweight or spring, or shorter links with the elbow mass moved toward the shoulder.

**Base:** gravity puts almost no torque on a vertical rotation axis, but the arm tries to tip over. Carry the weight on a bearing (not the servo shaft), and clamp or weight the base plate.

### 1.5 Critical safety rules

**Never power servos from the Arduino 5V pin.**

- A single MG996R can draw 500–900 mA while moving and up to about 2.5 A stalled. Six servos can ask for more than 10 A.
- The Arduino's USB input and on-board regulator are built for logic, not motors. The UNO R3's USB resettable fuse is about 500 mA.
- Result: the voltage sags and the board **browns out and resets**, the servos twitch, and the regulator, board or USB port can overheat or be damaged.
- Motor noise on the logic rail also corrupts I2C and serial data. [Adafruit's driver guide](https://learn.adafruit.com/16-channel-pwm-servo-driver?view=all) warns against this.

**Common ground is required.** A signal voltage only has meaning relative to ground.

- Arduino GND → PCA9685 GND header pin. PSU (−) → PCA9685 power terminal (−). The board joins them.
- Do **not** join the positives. PSU (+) goes only to V+. Arduino 5V goes only to VCC.
- Servo current must return to the PSU through the thick power wire, never through the thin Arduino GND jumper.

**Also:**

- Check polarity and measure the supply with a multimeter before plugging in servos. Do not exceed 6.8 V.
- Fit a switch in the V+ line as the emergency stop, rated at least 10 A DC. A stop command in software, or losing the signal, may not release a digital servo.
- **Current budget:** three DS3218 at 5 V stall (5.4 A) plus three smaller servos at up to 2.5 A each is about 13 A worst case. 10 A is adequate for slew-limited motion, not for everything stalled at once. A buzzing, hot or stuck servo means power off.
- **Connector limits:** small barrel jacks are often rated near 5 A (?). For a 10 A supply, cutting off the plug and clamping the bare leads in screw terminals is safer. Adafruit publishes no current rating for the #815's V+ traces (?). If wires or the board run warm, feed base, shoulder and elbow power from a separate fused terminal strip and take only their signal and ground from the PCA9685.
- **Capacitor:** 1000 µF across V+ and GND, stripe to GND. Adafruit suggests starting at about 100 µF per servo and has a through-hole spot for it. It smooths dips; it does not fix an undersized supply.
- Use 18 AWG or thicker for the PSU leads. Keep fingers out of the joints while powered.

---

## 2. Path B: Stewart-platform hexapod vs. 18-servo walker

"Hexapod" names two different machines.

| | **6-DOF Stewart platform** | **18-servo walking hexapod** |
|---|---|---|
| What it is | Fixed base, moving top plate, 6 push-rods | Spider robot: 6 legs × 3 joints |
| Motion | Top plate moves in X, Y, Z, roll, pitch, yaw over a small range | Walks |
| Servos | 6 | 18 |
| Driver boards | 1 PCA9685 | 2 (16 channels each) |
| Power | Same bench supply for light loads | Much more current, battery and regulator for untethered use |
| Math | One closed-form inverse-kinematics formula, run 6 times | Per-leg IK plus gait planning and balance |
| Good for | Precision positioning, IMU self-levelling, motion simulation | Locomotion |

**Recommendation: build the Stewart platform as the second project.** It needs a third of the servos, one driver, and no battery or gait code.

It shares the PCA9685 driver, the slew limiter, the serial protocol and the rotation-matrix toolbox with the serial arm. The IK formulas themselves differ: the arm uses triangle geometry on a chain (forward kinematics is easy), while the Stewart platform's IK is direct and its forward kinematics is hard.

### 2.1 Rotary Stewart IK

For each leg `i`:

```
l = T + R·p_i − b_i                    // vector from servo shaft b_i to top joint p_i
L = |l|² − (s² − a²)                   // s = rod length, a = servo horn length
M = 2·a·l_z
N = 2·a·(cos β_i · l_x + sin β_i · l_y)   // β_i = angle of that servo's horn plane
α_i = asin( L / sqrt(M² + N²) ) − atan2(N, M)
```

- `T` is plate translation (including home height) and `R` is plate rotation.
- If `|L| > sqrt(M² + N²)`, the pose is unreachable. Reject it instead of sending a value.
- Servos come in mirrored pairs, so half need the sign or angle reversed. Verify each with a small test move.

Linear actuators also work, but cost more and are usually slower. Use rotary servos.

### 2.2 BOM delta from the arm

| Part | Qty | Cost | Notes |
|------|-----|------|-------|
| Servos, **identical set of 6** | 6 | $29.94 (MG996R) or $102 (DS3218) | Prices from 1.1. Arm servos are mixed sizes, so do not reuse them. |
| Push-rods with a ball joint at each end | 6 rods, 12 joints | $5.99 for [12 × M3 rod ends](https://us.store.bambulab.com/products/m3-aluminum-rod-end-ball-joint) | Listed articulation is about 20°. Check in CAD; RC-style ball links with more swing may be needed. |
| M3 threaded rod, screws, spacers | — | (?) | All six rods must be the same length. |
| Base plate and top plate | 2 | (?) | Printed or laser-cut. |
| Optional IMU: [Adafruit BNO085, #4754](https://www.adafruit.com/product/4754) | 1 | $29.50 | For self-levelling. |

**Delta: about $36 (MG996R) or $108 (DS3218), plus rod and plate material.** The IMU adds $29.50.

**Torque check:** 1 kg of plate and payload split over 6 legs on a 25 mm horn is about 0.42 kg·cm per servo in the ideal case. Rod angle and off-centre loads raise it several times, still well within an MG996R. DS3218 buys stiffness and less play.

An 18-servo walker with MG996R would cost about $90 in servos and $29.90 in two drivers before frame, battery and regulator.

---

## 3. Wiring and motion protocol

### 3.1 Pinout

| Arduino UNO (R3/R4) or Nano | PCA9685 (#815) |
|---|---|
| A4 (SDA) | SDA |
| A5 (SCL) | SCL |
| 5V | VCC (logic only) |
| GND | GND |
| not connected | OE (the board holds it low, so outputs are on) |

| Power | PCA9685 |
|---|---|
| External supply (+), 5–6 V 10 A, through the switch | V+ screw terminal (+) |
| External supply (−) | screw terminal GND (−) |
| 1000 µF capacitor | across V+ and GND, observe polarity |

Mega 2560: SDA = 20, SCL = 21. Default I2C address: `0x40`.

| Channel | Joint (arm) | Stewart |
|---|---|---|
| 0 | Base | 8 = leg 1 |
| 1 | Shoulder | 9 = leg 2 |
| 2 | Elbow | 10 = leg 3 |
| 3 | Wrist pitch | 11 = leg 4 |
| 4 | Wrist roll | 12 = leg 5 |
| 5 | Gripper | 13 = leg 6 |

Servo plug: brown/black = GND (outer row), red = V+, orange/yellow = signal.

### 3.2 Serial protocol

115200 baud, ASCII, one command per line ending in `\n`. Angles are degrees.

| Send | Meaning | Reply |
|---|---|---|
| `J,j0,j1,j2,j3,j4,j5` | Move all joints (clamped to soft limits) | `OK` |
| `H` | Go to home pose | `OK` |
| `S` | Freeze at current position | `OK` |
| `?` | Report commanded positions | `P,p0,p1,p2,p3,p4,p5` |

Example: `J,90,75,110,90,90,60`. Errors: `ERR,count`, `ERR,number`, `ERR,extra`, `ERR,long`, `ERR,cmd`. The board prints `READY` after start-up.

Use this rather than JSON: it needs no library and little RAM. The positions are **commanded** values, because hobby servos report nothing back.

### 3.3 Firmware

Library: **Adafruit PWM Servo Driver Library** (Arduino Library Manager). Non-blocking, 50 Hz, with a trapezoidal speed profile per joint and staggered starts so the servos do not all draw peak current together.

Status: the motion and parsing logic was run in a simulation on a PC (targets reached, no overshoot, bad input rejected). It has **not** been compiled with the Arduino toolchain or run on hardware.

```cpp
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>

Adafruit_PWMServoDriver pwm(0x40);

const uint8_t N = 6;                 // PCA9685 channels 0..5: base, shoulder, elbow, wristPitch, wristRoll, gripper
const float LO[N]   = {20, 30, 20, 20, 20, 40};      // soft limits, deg (tune on the real arm)
const float HI[N]   = {160, 150, 160, 160, 160, 120};
const float HOME[N] = {90, 90, 90, 90, 90, 90};
const float VMAX[N] = {60, 45, 60, 90, 120, 120};    // deg/s
const float AMAX[N] = {120, 90, 120, 180, 240, 240}; // deg/s^2
const uint16_t US_MIN[N] = {500, 500, 500, 750, 750, 750};        // pulse at 0 deg
const uint16_t US_MAX[N] = {2500, 2500, 2500, 2250, 2250, 2250};  // pulse at 180 deg

float pos[N], vel[N], tgt[N];
unsigned long startAt[N];
unsigned long lastTick = 0;
char line[64];
uint8_t len = 0;
bool overflow = false;

void writeJoint(uint8_t i) {
  pwm.writeMicroseconds(i, US_MIN[i] + (US_MAX[i] - US_MIN[i]) * (pos[i] / 180.0f));
}

void stopAll() {
  for (uint8_t i = 0; i < N; i++) { tgt[i] = pos[i]; vel[i] = 0; }
}

void command(const float *a) {
  unsigned long now = millis();
  uint8_t k = 0;
  for (uint8_t i = 0; i < N; i++) {
    float t = constrain(a[i], LO[i], HI[i]);
    if (t != tgt[i] && vel[i] == 0) startAt[i] = now + 60UL * k++;  // stagger starts from rest
    tgt[i] = t;
  }
}

void handleLine(char *s) {
  if (!strcmp(s, "S")) { stopAll(); Serial.println(F("OK")); return; }
  if (!strcmp(s, "H")) { command(HOME); Serial.println(F("OK")); return; }
  if (!strcmp(s, "?")) {
    Serial.print('P');
    for (uint8_t i = 0; i < N; i++) { Serial.print(','); Serial.print(pos[i], 1); }
    Serial.println();
    return;
  }
  if (s[0] == 'J' && s[1] == ',') {
    float a[N];
    char *p = s + 1;
    for (uint8_t i = 0; i < N; i++) {
      if (*p != ',') { Serial.println(F("ERR,count")); return; }
      char *end;
      a[i] = strtod(p + 1, &end);
      if (end == p + 1 || !isfinite(a[i])) { Serial.println(F("ERR,number")); return; }
      p = end;
    }
    if (*p) { Serial.println(F("ERR,extra")); return; }
    command(a);
    Serial.println(F("OK"));
    return;
  }
  Serial.println(F("ERR,cmd"));
}

void readSerial() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      line[len] = 0;
      if (overflow) Serial.println(F("ERR,long"));
      else if (len) handleLine(line);
      len = 0; overflow = false;
    } else if (len < sizeof(line) - 1) line[len++] = c;
    else overflow = true;
  }
}

void step(uint8_t i, float dt) {
  float err = tgt[i] - pos[i];
  if (err == 0 && vel[i] == 0) return;
  float dv = AMAX[i] * dt;
  // fastest speed from which we can still brake to zero at the target
  float brake = sqrt(2 * AMAX[i] * fabs(err) + 0.25f * dv * dv) - 0.5f * dv;
  float want = min(brake, VMAX[i]) * (err >= 0 ? 1 : -1);
  vel[i] += constrain(want - vel[i], -dv, dv);
  if (fabs(err) <= max(fabs(vel[i]) * dt, 0.05f) && fabs(vel[i]) <= 2 * dv) {
    pos[i] = tgt[i]; vel[i] = 0;
  } else {
    pos[i] = constrain(pos[i] + vel[i] * dt, LO[i], HI[i]);
  }
  writeJoint(i);
}

void setup() {
  Serial.begin(115200);
  pwm.begin();
  pwm.setOscillatorFrequency(27000000);  // per-board; calibrate
  pwm.setPWMFreq(50);
  delay(10);
  // Hobby servos report no position, so the first pulse jumps at full speed.
  // Support the arm near HOME, then energize one joint at a time.
  for (uint8_t i = 0; i < N; i++) {
    pos[i] = tgt[i] = HOME[i];
    vel[i] = 0;
    writeJoint(i);
    delay(500);
  }
  lastTick = millis();
  Serial.println(F("READY"));
}

void loop() {
  readSerial();
  unsigned long now = millis();
  if (now - lastTick < 20) return;       // 50 Hz, no delay()
  lastTick = now;
  for (uint8_t i = 0; i < N; i++)
    if ((long)(now - startAt[i]) >= 0) step(i, 0.02f);
}
```

### 3.4 Bring-up order

1. Upload with the servo supply **off**. Confirm `READY` in the serial monitor at 115200.
2. Measure the supply voltage and polarity.
3. Test one servo at a time, horn not attached to the arm. Narrow `US_MIN`/`US_MAX` if it buzzes at either end (start at 1000–2000 if unsure).
4. Fit horns with each servo at 90°.
5. Set `LO`/`HI` so no joint can hit the frame.
6. Assemble, run slowly with no payload, and check servo temperature after a minute.
