# Object Recognition Without a Raspberry Pi (Arduino Robotic Arm & Hexapod)

> **Blocker Solved:** *"Don't have any raspberry pi's for object recognition though"*
>
> **Bottom Line:** Not having a Raspberry Pi 3 or Pi 4 on Day 1 is an **advantage**, not a blocker. An Arduino handles real-time servo PWM and inverse kinematics (IK) best when vision runs elsewhere—and you already own a computer 10×–30× faster than an older Pi (`Path 1`, **$0 today**), with `$10–$38 (?)` standalone smart cameras ready whenever you cut the USB cord for a walking hexapod (`Path 2`).

---

## Executive Summary: Which Path Should Taedyn Use?

| Path | Hardware Cost | Tethered to PC? | Typical Vision FPS | Best For | Recommended Starting Point |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Path 1: Laptop Brain + USB Serial** | **$0** (existing laptop + webcam + Arduino USB cable) | Yes (USB cable; or Wi-Fi later) | **30–60+ FPS** (OpenCV/ArUco) / **30–120+ FPS** (YOLOv8n) | **Day-1 Robotic Arm** desk pick-and-place & IK tuning | **Start here this weekend ($0)** |
| **Path 2A: DFRobot HuskyLens (K210)** | **~$34.90–$38.40 `(?)`** | **No** (4 wires to Arduino I2C/UART) | **25–30+ FPS** (color/tags/tracking) | **Hexapod target tracking** & untethered arm with **zero AI setup** | **Best plug-and-play standalone sensor** |
| **Path 2B: Seeed XIAO ESP32S3 Sense** | **~$19.90 `(?)`** *(ESP32-CAM: ~$6–$14 `(?)`)* | **No** (UART to Arduino, or Wi-Fi stream to PC) | **10–25 FPS** (blobs / TinyML FOMO) or Wi-Fi MJPEG | **Ultra-light hexapod head** (tiny 21×17.8 mm) & budget builds | **Best sub-$25 wireless / TinyML sensor** |
| **Path 2C: OpenMV Cam (H7 / RT1062)** | **$80–$200 `(?)`** *(exceeds $65 tier today)* | **No** (UART / RPC to Arduino) | **30–60+ FPS** (blobs / 3D AprilTags) | Custom MicroPython machine vision & 6-DOF AprilTag pose | Only if custom onboard MicroPython is required |
| **Path 3: Pi 5 + AI HAT+ / Jetson Orin Nano Super** | **~$180–$320+ `(?)`** | **No** (full Linux SBC onboard) | **30–60+ FPS** (hardware NPU/CUDA) | Autonomous multi-room SLAM, ROS 2, depth cameras, local VLMs | **Wait for Phase 3** after kinematics are rock-solid |

---

## Path 1 — $0 Day-1 "Laptop Brain + USB Serial" Pipeline (Recommended Immediately)

### Why a Laptop + Webcam Crushes an Older Raspberry Pi 3/4
When building a desk-mounted Arduino robotic arm, the arm is *already* sitting next to your laptop on a USB cable for serial debugging and firmware uploads. Running computer vision on that laptop instead of hunting down an older Raspberry Pi wins on every metric:

| Metric | Raspberry Pi 3B+ (CPU) | Raspberry Pi 4 (CPU) | Modern Laptop (CPU / iGPU / MPS / CUDA) |
| :--- | :--- | :--- | :--- |
| **Extra Cost** | ~$35–$55 `(?)` + SD + PSU + Pi Cam | ~$55–$95 `(?)` + SD + PSU + Pi Cam | **$0** (uses built-in or USB webcam) |
| **YOLOv8n (640×640, default `.pt`)** | `< 0.5 FPS` (`3,000+ ms`/frame) | `~0.7–1.0 FPS` (`1,000–1,500 ms`/frame) | **25–120+ FPS** (`8–40 ms`/frame) |
| **YOLOv8n (optimized NCNN/ONNX 320×320)** | `~1.5–3 FPS` (`350–600 ms`/frame) | `~11–20 FPS` (`50–90 ms`/frame) | **60+ FPS** (capped by webcam frame rate) |
| **OpenCV HSV + ArUco Homography** | `~10–18 FPS` @ 720p | `~25–30 FPS` @ 720p | **30–60 FPS** @ 1080p with live debug GUI |
| **Setup Friction** | OS flash, SSH, power brownouts, ARM wheel compiles | OS flash, thermal throttling, ARM runtime export | **`pip install` in 60 seconds, instant live preview** |

> **Tip — Phone as Overhead Webcam ($0):** If your laptop's lid camera can't point down at the desk and you don't have a spare USB webcam, mount an old smartphone on a gooseneck/box overhead using USB/Wi-Fi webcam mode (e.g., DroidCam, Continuity Camera, or IP Webcam) as an instant `cv2.VideoCapture` source.

---

### Verified Python Stack & Modern API Versions
Verified live on PyPI:
- **[`opencv-python`](https://pypi.org/project/opencv-python/) (`v5.1.0.95`)** — Core image capture, HSV color/contour detection, **`cv2.aruco`** marker detection, and **`cv2.getPerspectiveTransform`** planar desk homography.
  - *Important 2025/2026 Packaging Note:* Starting in OpenCV 4.7+ and continuing in OpenCV 5.x, `cv2.aruco` was merged into OpenCV's main `objdetect` module. Standard `opencv-python` includes `cv2.aruco` out of the box (do **not** install `opencv-python` and `opencv-contrib-python` simultaneously in the same virtual environment).
  - *Breaking API Alert:* Legacy tutorials call `cv2.aruco.detectMarkers()` and `cv2.aruco.DetectorParameters_create()`, which raise `AttributeError` in modern OpenCV (4.7 through 5.1+). Always use the object-oriented **`cv2.aruco.ArucoDetector`** class shown below.
- **[`ultralytics`](https://pypi.org/project/ultralytics/) (`v8.4.244`)** — Official package for **[YOLOv8n](https://docs.ultralytics.com/models/yolov8/)** (`YOLO("yolov8n.pt")`, ~6.2 MB nano weights, 80 pre-trained COCO object classes like cups, bottles, scissors, cell phones, sports balls, plus easy custom training).
- **[`pyserial`](https://pypi.org/project/pyserial/) (`v3.5`)** — High-speed `115200` baud UART link to the Arduino over its standard USB cable.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install opencv-python ultralytics pyserial
```

---

### Exact End-to-End Data Flow

```text
[Overhead Webcam]
       │  (720p / 1080p BGR frames @ 30 FPS)
       ▼
[Python: OpenCV HSV Thresholding  OR  Ultralytics YOLOv8n]
       │  Object pixel centroid (u, v) + class ID
       ▼
[Python: cv2.aruco 4-Corner Homography (cv2.perspectiveTransform)]
       │  Real-world desk coordinates (X_mm, Y_mm) relative to arm base J1
       ▼
[USB Serial @ 115200 baud (pyserial)]
       │  ASCII packet: "<125.4,-32.0,15.0,1>\n"  (X mm, Y mm, Z mm, Class/Color ID)
       ▼
[Arduino Firmware: Non-blocking Serial Parser -> Inverse Kinematics -> Servo Angles]
```

**Why split the brain this way?**
- **Python (Laptop)** does heavy matrix math, neural-net inference, camera calibration, and draws a live HUD overlay on your laptop screen so you can visually verify target `(X_mm, Y_mm)` *before* moving a single servo.
- **Arduino** stays 100% deterministic—interpolating smooth 50 Hz servo trajectories, reading limit switches/current sensors, and converting `(X_mm, Y_mm, Z_mm)` into base, shoulder, elbow, and wrist angles.

---

### 4-Step Desk Calibration Guide (15-Minute Weekend Setup)

Using 4 printed **ArUco fiducial markers** taped around the arm's reachable workspace solves camera tilt, zoom, and pixel-to-millimeter scaling in one shot via planar homography (`cv2.getPerspectiveTransform`). Even if your webcam is clamped at a slight angle, any point lying on the desk plane maps accurately to millimeter coordinates relative to the robot's base. *(Mount the camera as close to straight overhead as practical so 20–40 mm tall objects have minimal perspective parallax.)*

#### Step 1 (3 min) — Generate & Print 4 ArUco Corner Markers (IDs `0`, `1`, `2`, `3`)
Either print four `30 mm × 30 mm` markers from **[chev.me/arucogen](https://chev.me/arucogen/)** (Dictionary: **`4x4 (50)`**, Marker IDs: **`0, 1, 2, 3`**), or generate a crisp printable PNG directly with Python:

```python
import cv2

aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
for marker_id in range(4):
    img = cv2.aruco.generateImageMarker(aruco_dict, marker_id, 200)
    # CRITICAL: Add a white quiet-zone border so ArucoDetector can isolate outer black edges
    padded = cv2.copyMakeBorder(img, 30, 30, 30, 30, cv2.BORDER_CONSTANT, value=255)
    cv2.imwrite(f"aruco_id_{marker_id}.png", padded)
```
Cut them out, leaving at least a **5 mm white paper margin** all the way around the black square.

#### Step 2 (4 min) — Tape Markers Around the Pick Zone & Measure Once with a Ruler
1. Clamp or tape the Arduino robotic arm base to the desk so it cannot shift.
2. Mark your origin **`(0, 0)` mm** on the desk directly under the center of the arm's **base rotation axis (J1)**, with **`+Y`** pointing straight forward into the workspace and **`+X`** pointing to the right.
3. Tape the 4 ArUco markers flat on the desk forming a rectangle around the arm's sweet-spot reach (for a typical hobby desktop arm, roughly `Y = 80 mm` to `240 mm`, `X = -100 mm` to `+100 mm`):
   - **ID `0`** (Bottom-Left): e.g., `(-100.0, 80.0)` mm
   - **ID `1`** (Bottom-Right): e.g., `(+100.0, 80.0)` mm
   - **ID `2`** (Top-Right): e.g., `(+100.0, 240.0)` mm
   - **ID `3`** (Top-Left): e.g., `(-100.0, 240.0)` mm
4. Use a millimeter ruler to measure the exact `(X_mm, Y_mm)` of the **center** of each taped marker relative to `(0, 0)` and type those 4 numbers into `WORLD_CORNERS_MM` in your script.

#### Step 3 (4 min) — Compute Live Pixel-to-Millimeter Homography (`cv2.getPerspectiveTransform`)
Run this ready-to-use Python bridge (supports **both** fast HSV color tracking for colored blocks and **YOLOv8n** for real everyday objects, plus auto-recalibrates whenever all 4 ArUco markers are visible):

```python
import time
import cv2
import numpy as np
import serial
from ultralytics import YOLO

# 1. Measured (X_mm, Y_mm) center of ArUco IDs 0, 1, 2, 3 relative to arm base (0, 0)
WORLD_CORNERS_MM = np.array([
    [-100.0,  80.0],  # ID 0: Bottom-Left
    [ 100.0,  80.0],  # ID 1: Bottom-Right
    [ 100.0, 240.0],  # ID 2: Top-Right
    [-100.0, 240.0],  # ID 3: Top-Left
], dtype=np.float32)

# 2. Modern OpenCV 4.7+ / 5.1+ ArUco setup
aruco_dict = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
aruco_params = cv2.aruco.DetectorParameters()
aruco_params.cornerRefinementMethod = cv2.aruco.CORNER_REFINE_SUBPIX
detector = cv2.aruco.ArucoDetector(aruco_dict, aruco_params)

# 3. Load YOLOv8n (auto-downloads yolov8n.pt ~6.2 MB on first run)
model = YOLO("yolov8n.pt")

# 4. Optional Arduino USB Serial link (set SERIAL_PORT = None for dry-run vision test)
SERIAL_PORT = "/dev/ttyACM0"  # e.g., "/dev/ttyUSB0" on Linux or "COM4" on Windows
ser = None
if SERIAL_PORT:
    ser = serial.Serial(SERIAL_PORT, 115200, timeout=0.1)
    time.sleep(2.0)  # Wait for Arduino DTR auto-reset to finish booting

cap = cv2.VideoCapture(0)
H_px_to_mm = None
last_send = 0.0

while True:
    ok, frame = cap.read()
    if not ok:
        break

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    corners, ids, _ = detector.detectMarkers(gray)

    # Update homography dynamically whenever all 4 desk markers (0..3) are visible
    if ids is not None:
        cv2.aruco.drawDetectedMarkers(frame, corners, ids)
        detected = {int(i): c[0].mean(axis=0) for c, i in zip(corners, ids.flatten())}
        if all(k in detected for k in (0, 1, 2, 3)):
            src_px = np.array([detected[0], detected[1], detected[2], detected[3]], dtype=np.float32)
            H_px_to_mm = cv2.getPerspectiveTransform(src_px, WORLD_CORNERS_MM)

    # Run YOLOv8n object detection (swap in cv2.inRange HSV mask for simple colored blocks)
    if H_px_to_mm is not None:
        results = model.predict(frame, imgsz=640, conf=0.5, verbose=False)[0]
        for box in results.boxes:
            x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
            cls_id = int(box.cls[0])
            u, v = (x1 + x2) / 2.0, (y1 + y2) / 2.0

            # Project pixel (u, v) -> desk millimeters (X_mm, Y_mm)
            pt_px = np.array([[[u, v]]], dtype=np.float32)
            x_mm, y_mm = cv2.perspectiveTransform(pt_px, H_px_to_mm)[0][0]

            cv2.rectangle(frame, (int(x1), int(y1)), (int(x2), int(y2)), (0, 255, 0), 2)
            cv2.putText(frame, f"ID:{cls_id} ({x_mm:.1f}, {y_mm:.1f})mm",
                        (int(x1), int(y1) - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 255, 0), 2)

            # Throttle serial packets (e.g. 5 Hz) so the arm finishes smooth moves
            if ser and (time.time() - last_send) > 0.2:
                z_pick_mm = 15.0  # Default block grasp height above desk
                ser.write(f"<{x_mm:.1f},{y_mm:.1f},{z_pick_mm:.1f},{cls_id}>\n".encode("ascii"))
                last_send = time.time()
            break  # Track highest-confidence target first

    cv2.imshow("Taedyn Arm Vision (Press Q to quit)", frame)
    if cv2.waitKey(1) & 0xFF == ord("q"):
        break

cap.release()
cv2.destroyAllWindows()
```

**Matching Arduino Non-Blocking Serial Parser (`115200` baud):**
Because the packet format `<X,Y,Z,CLASS>\n` is plain human-readable ASCII, Taedyn can test the Arduino IK directly from the **Arduino IDE Serial Monitor** (typing `<0.0,160.0,20.0,1>`) *before* even plugging in the camera script:

```cpp
// Reads "<120.5,160.0,15.0,1>\n" without blocking servo interpolation loops
void pollVisionSerial() {
  static char buf[48];
  static uint8_t idx = 0;
  static bool inPacket = false;

  while (Serial.available() > 0) {
    char c = Serial.read();
    if (c == '<') {
      idx = 0;
      inPacket = true;
    } else if (c == '>' && inPacket) {
      buf[idx] = '\0';
      inPacket = false;
      float x_mm, y_mm, z_mm;
      int classId;
      if (sscanf(buf, "%f,%f,%f,%d", &x_mm, &y_mm, &z_mm, &classId) == 4) {
        moveToTargetIK(x_mm, y_mm, z_mm, classId); // Feed straight into arm IK solver
      }
    } else if (inPacket && idx < sizeof(buf) - 1) {
      buf[idx++] = c;
    }
  }
}
```

#### Step 4 (4 min) — Touch-Test Verification & Hover Safety Check
1. Set `SERIAL_PORT = None` first, place a small test object (coin, cube, or bottle cap) at a known ruler mark like **`(0 mm, 160 mm)`**, and check the green overlay on the laptop screen. It should read within **`±2–3 mm`** of `(0.0, 160.0)mm`.
2. Enable serial with a **safe hover height** first (`z_pick_mm = 40.0` mm above the desk) so the closed gripper moves directly *over* the object without colliding with the table.
3. Measure any fixed mechanical offset (for example, if the gripper consistently stops 4 mm left of the target due to servo spline offset, add `X_OFFSET_MM = +4.0`), then drop `z_pick_mm` to grasp height.

---

## Path 2 — Standalone Smart Vision Sensors Wired Straight to Arduino (Zero PC Tether, Zero Pi)

When building the **walking hexapod** (where dragging a USB cable across the floor ruins mobility) or making a self-contained portable robotic arm demo, wire a low-power **smart vision sensor** straight to the Arduino's `I2C` (`SDA`/`SCL`) or `UART` (`RX`/`TX`) pins. The camera module processes pixels locally and sends only tiny coordinate packets (`xCenter, yCenter, width, height, ID`) to the Arduino.

### Side-by-Side Comparison of Verified Standalone Sensors

| Sensor | Verified Street Price | Processor & RAM | Camera & Display | Arduino Interface & Library | Best Fit & Tradeoffs |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **[DFRobot Gravity: HuskyLens](https://www.dfrobot.com/product-1922.html)** (`SEN0305` / `SEN0336`) | **$34.90–$38.40 `(?)`** *(PRO `SEN0336`: ~$45–$55+ `(?)`)* | Kendryte K210 dual-core RISC-V @ 400 MHz + KPU | OV2640 (2MP) + **built-in 2.0" IPS screen** | I2C or UART (3.3V–5V tolerant) — [`HUSKYLENSArduino`](https://github.com/HuskyLens/HUSKYLENSArduino) (`HUSKYLENS.h`) | **#1 Plug-and-Play Pick.** One-button object/color/AprilTag learning right on the screen; **zero PC AI code**. |
| **[Seeed Studio XIAO ESP32S3 Sense](https://www.seeedstudio.com/Seeed-Studio-XIAO-ESP32S3-Sense-p-5639.html)** | **~$19.90 `(?)`** *($17–$28 across distributors)* | ESP32-S3R8 dual-core LX7 @ 240 MHz (SIMD vector AI), 8MB PSRAM, 8MB Flash | OV3660 (3MP), no screen, **USB-C onboard** (21×17.8 mm) | 3.3V UART / I2C + Wi-Fi/BLE — [`esp32-camera`](https://github.com/espressif/esp32-camera) / [`Seeed_Arduino_SSCMA`](https://github.com/Seeed-Studio/Seeed_Arduino_SSCMA) | **#1 Budget & Hexapod Weight Pick.** Tiny thumb-sized module; does local TinyML/color blobs *or* streams Wi-Fi video to Path 1 laptop. |
| **[Espressif ESP32-S3-EYE](https://www.espressif.com/en/products/devkits/esp-eye/overview)** | **~$35.00–$45.00 `(?)`** | ESP32-S3 dual-core LX7 @ 240 MHz, 8MB Octal PSRAM, 8MB Flash | OV2640 (2MP) + **1.3" LCD** + IMU + mic | 3.3V UART + Wi-Fi/BLE — [`esp-who`](https://github.com/espressif/esp-who) / [`esp32-camera`](https://github.com/espressif/esp32-camera) | Official Espressif AI devkit with screen, though HuskyLens is much faster to set up for pure Arduino I2C/UART use. |
| **Ai-Thinker ESP32-CAM** *(+ `ESP32-CAM-MB` USB dock)* | **~$6.00–$10.00 `(?)`** *(~$8–$14 `(?)` w/ USB dock)* | Older ESP32-S dual-core LX6 @ 240 MHz (no AI vector extensions), 4MB PSRAM | OV2640 (2MP), no screen, **no USB port on board** | 3.3V UART + Wi-Fi — [`esp32-camera`](https://github.com/espressif/esp32-camera) | Cheapest possible Wi-Fi camera, **but** lacks USB-C and LX7 SIMD instructions—spend ~$8 more for XIAO ESP32S3 Sense instead. |
| **[OpenMV Cam H7 R2](https://openmv.io/products/openmv-cam-h7-r2) / [RT1062](https://openmv.io/products/openmv-cam-rt)** | **H7 R2: ~$80 `(?)`** / **RT1062: $150–$200 `(?)`** *(H7 Plus: ~$185 `(?)`)* | STM32H743 (480 MHz) or NXP i.MX RT1062 (600 MHz, 32MB SDRAM) | OV7725 (H7 R2) or OV5640 5MP (RT1062) | 3.3V UART / I2C / SPI — MicroPython `machine.UART` or [`openmv-arduino-rpc`](https://github.com/openmv/openmv-arduino-rpc) | Best embedded MicroPython IDE & native 6-DOF AprilTags, **but current pricing exceeds the $12–$65 hobbyist bracket**. |

*(Honorable Mention in the ~$32 `(?)` tier: **[Seeed Grove Vision AI Module V2](https://wiki.seeedstudio.com/grove_vision_ai_v2/)** pairs an Arm Cortex-M55 + Ethos-U55 micro-NPU running pre-packaged YOLOv8/FOMO models at ~30 FPS over I2C/UART via [`Seeed_Arduino_SSCMA`](https://github.com/Seeed-Studio/Seeed_Arduino_SSCMA); requires a separate CSI Pi-style camera cable/sensor or kit bundle at ~$35–$45 `(?)`.)*

---

### Deep Dive on the 3 Sensor Families

#### 1. DFRobot Gravity: HuskyLens (K210) — Zero-Code Standalone Winner
- **Live Links:** [DFRobot Store (`SEN0305`)](https://www.dfrobot.com/product-1922.html) | [Official Wiki & Pinout](https://wiki.dfrobot.com/HUSKYLENS_V1.0_SKU_SEN0305_SEN0336) | [Arduino Library Repo](https://github.com/HuskyLens/HUSKYLENSArduino)
- **Why It Shines on a Hexapod or Arm:** You don't write *any* vision code or train a model on a PC. Scroll the dial on the built-in 2.0-inch IPS screen to **Color Recognition**, **Object Tracking**, **Object Recognition** (20 pre-trained classes), **Object Classification**, or **Tag Recognition (AprilTags)**, point the crosshair at a ball or block, and click the physical **Learn** button.
- **Arduino Library Installation Gotcha:** Many guides refer to the library as `DFRobot_HUSKYLENS`, but the classic K210 HuskyLens library is **not indexed in the Arduino IDE's automated Library Manager** (only `DFRobot_HuskylensV2` for the $89.90 `(?)` HuskyLens 2 appears there). For the standard K210 HuskyLens:
  1. Download the `.zip` from **[HuskyLens/HUSKYLENSArduino](https://github.com/HuskyLens/HUSKYLENSArduino)**.
  2. In Arduino IDE, click **Sketch → Include Library → Add .ZIP Library...**
  3. Include `#include "HUSKYLENS.h"` and query `result.xCenter` (`0–320`), `result.yCenter` (`0–240`), `result.width`, `result.height`, and `result.ID` over I2C (`Wire`) or `Serial1`.
- **Power Rail Rule:** HuskyLens draws `~230 mA @ 5.0V` (`~320 mA @ 3.3V`). Power its `VCC` from your **regulated 5V logic/buck rail** (with common `GND`), not through a tiny Arduino Nano linear regulator if that regulator is already warm.

#### 2. Seeed XIAO ESP32S3 Sense / ESP32-S3-EYE / ESP32-CAM — Ultra-Cheap Dual-Mode Vision
- **Live Links:** [Seeed XIAO ESP32S3 Sense Store](https://www.seeedstudio.com/Seeed-Studio-XIAO-ESP32S3-Sense-p-5639.html) | [XIAO ESP32S3 Wiki](https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/) | [ESP32-S3-EYE Guide](https://github.com/espressif/esp-who/blob/master/docs/en/get-started/ESP32-S3-EYE_Getting_Started_Guide.md) | [`esp32-camera` Driver](https://github.com/espressif/esp32-camera)
- **Pick the XIAO ESP32S3 Sense (~$19.90 `(?)`) over the older ESP32-CAM (~$6–$14 `(?)`):** The classic ESP32-CAM uses an older LX6 core without vector ML acceleration and requires an external FTDI/MB USB adapter just to flash firmware. The **XIAO ESP32S3 Sense** plugs directly into USB-C, packs **8 MB PSRAM** + LX7 vector instructions (2×–5× faster TinyML inference), and is the size of a postage stamp (`21 × 17.8 mm`)—light enough to mount directly onto a hexapod's pan/tilt head or a robotic arm's wrist!
- **Two Ways to Use It with Your Arduino:**
  1. **100% Standalone Edge Mode (UART to Arduino):** Flash a quick Arduino sketch (using `esp32-camera` RGB565 blob tracking, SenseCraft AI / [`Seeed_Arduino_SSCMA`](https://github.com/Seeed-Studio/Seeed_Arduino_SSCMA), or an Edge Impulse **FOMO** object-centroid model at `96×96` or `160×160`) and send `<x,y,id>\n` over UART (`TX` -> Arduino `RX`). *(Note: ESP32 GPIOs are **3.3V only**—use a simple 2-resistor divider on any 5V Arduino Uno/Mega `TX -> ESP32 RX` wire; ESP32 `3.3V TX -> Arduino 5V RX` reads cleanly as logic HIGH directly.)*
  2. **Wireless Hexapod "FPV + Laptop Brain" Bridge:** Run Espressif's built-in `CameraWebServer` sketch on the XIAO ESP32S3 Sense and point Path 1's Python script at `cv2.VideoCapture("http://<esp32-ip>:81/stream")`. Now your laptop runs full **YOLOv8n** on live wireless video from the walking hexapod and sends gait steering commands back over Wi-Fi/UDP or Bluetooth!

#### 3. OpenMV Cam (H7 / RT1062) — High-End MicroPython Vision (Price Caveat)
- **Live Links:** [OpenMV Cam RT1062 Store](https://openmv.io/products/openmv-cam-rt) | [SparkFun RT1062 (`SEN-25035`)](https://www.sparkfun.com/openmv-cam-rt1062.html) | [OpenMV Cam H7 R2](https://openmv.io/products/openmv-cam-h7-r2) | [OpenMV Docs](https://docs.openmv.io/) | [`openmv-arduino-rpc`](https://github.com/openmv/openmv-arduino-rpc)
- **Capabilities:** Programmed in clean **MicroPython** inside OpenMV IDE (`img.find_blobs()`, `img.find_apriltags()` returning full 3D `x_translation, y_translation, z_translation` and roll/pitch/yaw, plus TFLite object detection) and talks straight to Arduino over hardware `UART(3, 115200)` (`P4 TX` / `P5 RX`) or the official **`openmv-arduino-rpc`** packet library.
- **Honest Budget Verdict:** While older OpenMV boards years ago sat near $65, current official pricing puts the legacy **H7 R2 at $80.00 `(?)`** and the active flagship **RT1062 at $150.00–$200.00 `(?)`** (**H7 Plus at $185.00 `(?)`**). Unless you specifically need standalone onboard 6-DOF AprilTag math in MicroPython, **Path 1 ($0)** + **HuskyLens (~$35 `(?)`)** or **XIAO ESP32S3 Sense (~$20 `(?)`)** saves $115–$180 for better servos and batteries.

---

## Path 3 — Untethered Phase 3 Upgrade (When a Pi 5 or Jetson Actually Makes Sense)

### The Golden Rule: "Earn the Linux SBC"
Adding a Raspberry Pi or Jetson on Day 1 doubles your debugging surface (Linux camera drivers, systemd startup scripts, Wi-Fi networking, high-current 5V/3A–5A battery buck regulators, and heat sinks) *before* a single servo moves reliably. **Wait for Phase 3 to buy an SBC**, and only upgrade when **all three** conditions are true:
1. **Arduino kinematics & power are already rock-solid** (smooth IK moves on the arm, stable tripod/wave gaits on the hexapod, zero servo rail brownouts).
2. **You must cut both the USB cable AND the local Wi-Fi link to your laptop**—for example, full multi-room autonomy, outdoor robotics, or competition rules requiring 100% onboard compute.
3. **Your workload exceeds microcontroller vision**—such as ROS 2 (`MoveIt 2` / `Nav2`), RGB-D 3D depth point clouds ( Oak-D / RealSense ), SLAM mapping, or multi-model YOLO + local Vision-Language Models (VLMs).

### Current 2025–2026 Phase 3 Hardware Reality Check
Global DRAM supply shortages in 2025–2026 significantly changed single-board computer value comparisons—verify live distributor pricing before buying:

| Upgrade Platform | Current Verified Street Price | AI Compute & Key Specs | Form-Factor Fit (Arm vs. Hexapod) |
| :--- | :--- | :--- | :--- |
| **[Raspberry Pi 5](https://www.raspberrypi.com/products/raspberry-pi-5/) + [Raspberry Pi AI HAT+](https://www.raspberrypi.com/products/ai-hat-plus/)** | **Pi 5 (4GB): ~$110 `(?)`** *(2GB: ~$77.50 `(?)`, 8GB: ~$175 `(?)` due to DRAM surge)* + **AI HAT+: $70 `(?)` (13 TOPS Hailo-8L)** or **$110 `(?)` (26 TOPS Hailo-8)** | Quad-core Cortex-A76 @ 2.4 GHz + PCIe Hailo NPU (`13` or `26 TOPS`), native `rpicam-apps` YOLO NPU offload, dual MIPI CSI camera ports | Compact & lighter (~80–110g with Active Cooler + HAT+); fits medium/large hexapod chassis on a dedicated 5V/5A UBEC. |
| **[NVIDIA Jetson Orin Nano Super Developer Kit](https://www.nvidia.com/en-us/autonomous-machines/embedded-systems/jetson-orin/nano-super-developer-kit/)** | **$249.00 `(?)`** (complete 8GB Dev Kit) | **67 TOPS** Ampere GPU (1,024 CUDA cores, 32 Tensor cores), 6-core Cortex-A78AE, **8GB LPDDR5** (102 GB/s), dual NVMe M.2, dual MIPI CSI, 7W–25W | **Best value per TOPS in 2026** (nearly matches Pi 5 8GB + AI HAT+ total cost while delivering full NVIDIA CUDA/TensorRT/Isaac ROS). Great for a stationary arm base or rover; heavy/power-hungry for small hobby-servo hexapods. |

---

## Recommended Build Roadmap for Taedyn

1. **This Weekend ($0 — Path 1):** Keep the Arduino plugged into the laptop over USB. Print 4 ArUco markers (`DICT_4X4_50`, IDs `0–3`), run the `opencv-python` + `ultralytics` (`YOLOv8n`) + `pyserial` pipeline above, and get the robotic arm picking real objects off the desk at **30+ FPS** without spending a dime.
2. **Untethered Hexapod / Portable Arm ($20–$38 `(?)` — Path 2):** Grab a **[DFRobot HuskyLens](https://www.dfrobot.com/product-1922.html)** (`~$34.90–$38.40 (?)`) for instant zero-code button-trained color/object/AprilTag tracking over 2 I2C wires, **or** a **[Seeed XIAO ESP32S3 Sense](https://www.seeedstudio.com/Seeed-Studio-XIAO-ESP32S3-Sense-p-5639.html)** (`~$19.90 (?)`) if you want a featherweight 21 mm head camera that can both run TinyML/blob tracking over UART and stream Wi-Fi video back to the laptop's YOLOv8 script.
3. **Future Heavy Autonomy ($180–$249+ `(?)` — Path 3):** Only step up to a **Pi 5 + AI HAT+** or **Jetson Orin Nano Super ($249 `(?)`)** once you outgrow single-camera target tracking and want onboard ROS 2 / 3D depth / SLAM.
