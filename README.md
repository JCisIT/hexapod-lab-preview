# HEXAPOD.INFO · Taedyn’s open robotics lab

Taedyn, start with a motion you want Kasper and JC to see. A good first demo is moving a small block between two ruler marks. You can try the math today with a laptop and no Raspberry Pi.

## Pick a machine

Open [the lab](index.html) directly in your browser. The drawings, calculations and a progress snapshot work offline. The [compact comparison](inline-model-preview.html) is a separate, temporary selector. Choosing a card never sends commands, changes files or orders parts.

1. **AR-6S · recommended first.** Choose Open simulator. Set X to 350 mm, Z and wrist pitch to 0°, and payload to 100 g. Expect about 10.17 kg·cm at the shoulder and 4.86 at the elbow. Increase to 200 g to see the warning. Try the yaw and gripper controls and copy a valid command. This “6-DOF” layout has five positioning/orientation axes plus the gripper.
2. **HEX-6P · parallel Stewart platform.** Explore surge, sway, heave, roll, pitch and yaw. A rotation matrix transforms the upper joints. Each distance is measured from servo shaft to transformed anchor. A horn and fixed rod must span that distance. Try the heave extremes to see limits. The diagram’s dimensions are simulation assumptions, not a drawing for fabrication. Check joint swing, mirrored servo signs and clearances before printing.
3. **HEX-18 · walking hexapod.** Change speed, stride and turn, then enable the optional front arm. The illustrated gait alternates tripods. The peak meter multiplies the MG996R stall-current range by 18 or 21. It is independent of speed. Plan a separate power system and two PWM boards. No walker or platform firmware is included.

Record the choice in [progress.json](progress.json) once agreed. For the first bench build the AR-6S research cart totals $164.29 (?) before tax, shipping, tools, hardware and printed parts. The $146–$184 (?) range includes substitutions. The cheaper DS3218 shoulder reaches only 1.77× at 5 V. Use the DS3225 shoulder for the modeled 350 mm / 100 g design. The 400 mm / 200 g redesign fails 2× even at the higher reference voltage. The Stewart estimate adds $36–$108 (?) to shared electronics, plus material.

## Bench power and firmware

**[arm_controller.ino](firmware/arm_controller/arm_controller.ino) is uncompiled / PC-modeled starter code. Servos MUST use an external 5V–6V 10A PSU with common ground to Arduino GND. NEVER power them from the Arduino 5V pin.** The priced cart uses 5 V. A 6 V 10 A alternative needs output, connector and individual servo voltage checks. Keep motor power off during wiring and upload.

| From | To |
|---|---|
| USB-powered UNO R3/R4 A4 and A5 | PCA9685 SDA and SCL respectively |
| Arduino 5V | PCA9685 VCC logic only |
| Arduino GND | PCA9685 GND header |
| External supply negative | Power terminal GND via a thick return wire |
| External supply positive | DC-rated cutoff switch of at least 10 A, then servo V+ only |
| 1000 µF 25 V capacitor | Across V+ and GND, striped negative lead to GND |
| Channels 0–5 | Base, shoulder, elbow, wrist pitch, wrist roll, gripper |

Never bridge VCC and V+. Measure voltage and polarity before connecting any servo. Use at least 18 AWG supply leads. Verify connector and distribution current ratings. The driver’s V+ trace rating is unconfirmed (?). Use a suitably rated fused distribution strip for high-current branches, sharing signal ground. Keep motor current out of the Arduino jumper. Stalls can exceed 10 A. Cut power on buzzing, binding or heating. Clamp the base, support the arm and keep fingers clear.

1. Install **Adafruit PWM Servo Driver Library** in Arduino IDE. Select the actual board and port. Compile and upload with motor power off. Default PCA9685 address is `0x40`.
2. Open Serial Monitor at **115200 baud, newline**. Wait for `READY`. Send `STATUS` for commanded positions. There is no encoder feedback. The first PWM pulse can move an unloaded servo immediately. Staggered startup and slew limiting cannot prevent stalls.
3. Test one unlinked servo at a time, switching power off before rewiring. Calibrate pulse endpoints, directions and soft limits. The provisional 1000–2000 µs mapping can give only about 90° of MG90D travel. Center each servo at 90° before fitting its horn. Narrow limits until the frame cannot bind.
4. With mechanical clearance verified, test small changes unloaded. The format is `J,90,90,90,90,90,45` followed by LF. `HOME` or `H` requests all 90°. `STATUS` or `?` returns a P line. `S` holds the commanded position. Use the physical cutoff to remove power. Disconnecting USB or closing Python is insufficient.

### What the arm model assumes

The two-link solver subtracts a 100 mm hand at the selected absolute pitch and solves the remaining triangle with 130 and 120 mm links. X is radial distance in the yaw plane. Z is measured above the shoulder axis. Positive yaw points right. The illustrative servo mapping is base 90° + yaw, shoulder 30° + elevation, elbow 20° + bend, wrist 90° + pitch − forearm elevation, roll 90°, then grip. Verify all offsets and signs in the simulator, bridge and physical assembly. Check every intermediate pose for collisions.

Gravity torque uses horizontal moment arms, estimated link masses and MG90S data as a proxy for MG90D (?). Compare static loads to 24.5 and 18 kg·cm stall torque at 5 V. A green result cannot establish continuous torque, dynamic stability or safe wiring. Weigh the finished parts and repeat the calculation.

## Laptop vision for $0 with existing equipment

From the project root, run the hardware-free test with Python 3. It requires no packages and prints four example J commands to standard output.

```sh
python3 vision/laptop_vision_bridge.py --sim
```

For the webcam, install dependencies in a virtual environment. Start in pixel preview mode with a green block. Press Q to exit. Tune HSV thresholds in the script for your lighting.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install opencv-python pyserial
python3 vision/laptop_vision_bridge.py --pixels
```

1. Mount the webcam above the desk. [Print ArUco 4×4 (50) markers](https://chev.me/arucogen/) numbered 0–3, with a 30 mm black square and at least 5 mm white margin.
2. Tape them flat in ID order from bottom left to bottom right, top right, top left. Measure **centers** from the base rotation axis with +X right and +Y forward. Replace the example `WORLD_CORNERS_MM` in [the bridge](vision/laptop_vision_bridge.py). Measure the height of the shoulder axis above the desk.
3. Run `python3 vision/laptop_vision_bridge.py` without a port. The four markers must all be visible in each frame for calibrated output. The overlay should agree with a known point such as (0, 160) mm within ±2–3 mm. Preview assumes zero shoulder height unless you pass `--shoulder-mm` with your measurement. Use a flat test target to minimize parallax. Optional object detection uses `python3 -m pip install ultralytics` and `--yolo` with a first-run weights download.
4. Verify hover commands, pulse calibration, offsets and clearance with the motor supply off. Close Serial Monitor before using a port. Add `--shoulder-mm` with the measured value and `--port` with your actual device to the camera command. Opening serial may reset the board and home the servos. With the arm supported and only after bench checks, tap Space once to send a valid hover pose. The tool height target is 40 mm above the desk at −60° pitch. Wait for motion to finish. An OK acknowledges receipt only. No automatic grasp is attempted.

## Share milestones with JC and Kasper

Confirm Taedyn’s exact GitHub username first. On his personal account, add and verify `@oregonstate.edu`, then [apply for the GitHub Student Developer Pack](https://github.com/settings/education/benefits) with enrollment evidence. [Pack details](https://education.github.com/pack) can change. Plan for Taedyn to own the repository and merge his milestone PRs. JC can have Write access if invited. A public progress page would let Kasper follow along without repository access.

For each milestone, use a branch and edit the root `progress.json`. Update `updated`, `activeStep`, the relevant phase’s `status` (todo, doing, done), `percent` (0–100), and `note`. Add a dated `log` entry with observed results or Kasper’s actual test notes. Change `parts` only when confirmed. Validate with `python3 -m json.tool progress.json` and include the change with code or CAD in a pull request.

When served over HTTP the site reads the adjacent JSON on load. Direct file opening uses the embedded snapshot. To refresh that copy, replace the object after `const snapshot=` in index.html with the updated JSON, retaining the trailing semicolon. For future Pages hosting publish the site root with its adjacent JSON. The CNAME file alone does not configure DNS or deploy the site.

Proposed private Drive layout under **Hexapod.info**:

- `01-CAD-STLs` for source CAD, print versions and license notes
- `02-BOM-Receipts` for orders and receipts, kept off the public site
- `03-Wiring-Code` for wiring diagrams and firmware references
- `04-Build-Photos-Videos` for demos and Kasper’s test notes

Research checked December 16, 2026. See [electronics and power](docs/research/01-bom-arduino-electronics.md), [vision and calibration](docs/research/02-vision-without-pi.md), and [CAD and student workflow](docs/research/03-cad-repos-student-workflow.md). The bridge solves IK on the laptop to match the firmware’s J protocol. The research’s alternative coordinate packet is incompatible with this sketch.
