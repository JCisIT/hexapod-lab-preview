"""HEX-6P overhead webcam ping-pong ball tracker & PD leveler.

--sim uses Python 3 stdlib only (no OpenCV/NumPy/pyserial required).
Live mode requires Space to send one pose unless --stream is explicitly enabled.
"""
import argparse
import math
import sys
import time

PLATE_RADIUS_MM = 90.0
MAX_TILT_DEG = 15.0
DEFAULT_KP = 0.15  # deg per mm offset (keeps 90 mm plate inside Stewart IK envelope)
DEFAULT_KD = 0.05  # deg per (mm/s) velocity damping

# ArUco 4x4 (50) IDs 0..3 corners on the top plate around center (0, 0). +X right, +Y forward.
PLATE_CORNERS_MM = [(-50.0, -50.0), (50.0, -50.0), (50.0, 50.0), (-50.0, 50.0)]

# Starting HSV thresholds for an orange/yellow ping-pong ball under bench lighting.
DEFAULT_HSV_LOW = (8, 110, 100)
DEFAULT_HSV_HIGH = (35, 255, 255)

SIM_OFFSETS_MM = [(0.0, 0.0), (30.0, 0.0), (-25.0, 35.0), (55.0, -45.0)]


def clamp(value, low, high):
    return max(low, min(high, value))


def pd_level(x_mm, y_mm, vx_mm_s=0.0, vy_mm_s=0.0, kp=DEFAULT_KP, kd=DEFAULT_KD):
    """Compute corrective (roll_deg, pitch_deg) clamped to [-15, 15] deg.

    Stewart rotation matrix Rz(yaw)*Ry(pitch)*Rx(roll) yields top-plate Z offset:
      wz(ax, ay) = H_HOME + dz - sin(pitch)*ax + cos(pitch)*sin(roll)*ay
    Therefore:
      - Ball at +X needs +X lifted -> pitch < 0 -> pitch = -kp*x - kd*vx
      - Ball at +Y needs +Y lifted -> roll > 0  -> roll  = +kp*y + kd*vy
    """
    roll_deg = clamp(kp * y_mm + kd * vy_mm_s, -MAX_TILT_DEG, MAX_TILT_DEG)
    pitch_deg = clamp(-kp * x_mm - kd * vx_mm_s, -MAX_TILT_DEG, MAX_TILT_DEG)
    return roll_deg, pitch_deg


def format_pose_command(roll_deg, pitch_deg):
    r = 0.0 if abs(roll_deg) < 1e-6 else roll_deg
    p = 0.0 if abs(pitch_deg) < 1e-6 else pitch_deg
    return f"P,0,0,0,{r:.2f},{p:.2f},0"


class BallTrackerPD:
    """Tracks ball velocity across frames with derivative-kick protection."""

    def __init__(self, kp=DEFAULT_KP, kd=DEFAULT_KD):
        self.kp = kp
        self.kd = kd
        self.prev_xy = None
        self.prev_t = None

    def reset(self):
        self.prev_xy = None
        self.prev_t = None

    def update(self, x_mm, y_mm, now_s):
        vx = vy = 0.0
        if self.prev_xy is not None and self.prev_t is not None:
            dt = now_s - self.prev_t
            if 0.005 <= dt <= 0.5:
                vx = (x_mm - self.prev_xy[0]) / dt
                vy = (y_mm - self.prev_xy[1]) / dt
        self.prev_xy = (x_mm, y_mm)
        self.prev_t = now_s
        return pd_level(x_mm, y_mm, vx, vy, self.kp, self.kd)


def aruco_calibration(cv, np, detector, frame):
    if detector is None:
        return None
    corners, ids, _ = detector.detectMarkers(cv.cvtColor(frame, cv.COLOR_BGR2GRAY))
    if ids is None:
        return None
    centers = {}
    for marker_id, points in zip(ids.flatten(), corners):
        if marker_id in centers:
            return None
        centers[int(marker_id)] = points.reshape(4, 2).mean(axis=0)
    if not all(i in centers for i in range(4)):
        return None
    src = np.float32([centers[i] for i in range(4)])
    if not cv.isContourConvex(src) or cv.contourArea(src) <= 0:
        return None
    return cv.getPerspectiveTransform(src, np.float32(PLATE_CORNERS_MM))


def detect_ball(cv, frame, hsv_low, hsv_high):
    blurred = cv.GaussianBlur(frame, (5, 5), 0)
    hsv = cv.cvtColor(blurred, cv.COLOR_BGR2HSV)
    mask = cv.inRange(hsv, hsv_low, hsv_high)
    kernel = cv.getStructuringElement(cv.MORPH_ELLIPSE, (5, 5))
    mask = cv.morphologyEx(mask, cv.MORPH_OPEN, kernel)
    mask = cv.morphologyEx(mask, cv.MORPH_CLOSE, kernel)
    contours, _ = cv.findContours(mask, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
    best = None
    best_area = 150.0
    for cnt in contours:
        area = cv.contourArea(cnt)
        if area <= best_area:
            continue
        perim = cv.arcLength(cnt, True)
        if perim <= 0:
            continue
        circularity = 4.0 * math.pi * area / (perim * perim)
        if circularity < 0.50:
            continue
        moments = cv.moments(cnt)
        if moments["m00"] > 0:
            best = (moments["m10"] / moments["m00"], moments["m01"] / moments["m00"])
            best_area = area
    return best


def pixel_to_plate_mm(cv, np, point_px, matrix, manual_cal):
    if matrix is not None:
        xy = cv.perspectiveTransform(np.float32([[point_px]]), matrix)[0, 0]
        return float(xy[0]), float(xy[1])
    if manual_cal is not None:
        cx, cy, r_px = manual_cal
        scale = PLATE_RADIUS_MM / r_px
        return (point_px[0] - cx) * scale, (cy - point_px[1]) * scale
    return None


def open_controller(port_name):
    import serial

    port = serial.Serial(port_name, 115200, timeout=0.5, write_timeout=1)
    time.sleep(3.5)
    port.reset_input_buffer()
    port.write(b"STATUS\n")
    if not port.readline().startswith(b"P,"):
        port.close()
        raise SystemExit("Controller did not answer STATUS. Check READY and baud.")
    return port


def send_command(port, cmd, stream_mode):
    port.write((cmd + "\n").encode("ascii"))
    reply = port.readline().strip()
    if reply == b"OK":
        return True
    if stream_mode and reply == b"ERR,reach":
        print(f"WARN: controller rejected {cmd} ({reply.decode('ascii', 'replace')})", file=sys.stderr)
        return False
    raise SystemExit(f"Controller rejected {cmd}: {reply!r}")


def live(args):
    import cv2 as cv
    import numpy as np

    detector = None
    if not args.pixels and not args.manual and args.plate_px is None:
        ar = cv.aruco
        detector = ar.ArucoDetector(ar.getPredefinedDictionary(ar.DICT_4X4_50))

    manual_cal = tuple(args.plate_px) if args.plate_px is not None else None
    click_center = None

    def on_mouse(event, x, y, _flags, _param):
        nonlocal manual_cal, click_center
        if event != cv.EVENT_LBUTTONDOWN:
            return
        if click_center is None:
            click_center = (float(x), float(y))
        else:
            r_px = math.hypot(x - click_center[0], y - click_center[1])
            if r_px >= 10.0:
                manual_cal = (click_center[0], click_center[1], r_px)
            click_center = None

    camera = cv.VideoCapture(args.camera)
    port = None
    win_name = "HEX-6P Ball Leveler | Q quit | Space send | H home | R reset cal"
    tracker = BallTrackerPD(args.kp, args.kd)

    try:
        if not camera.isOpened():
            raise SystemExit("Camera unavailable. Use --sim to test without hardware.")
        if args.port:
            port = open_controller(args.port)

        cv.namedWindow(win_name)
        cv.setMouseCallback(win_name, on_mouse)
        last_send = 0.0
        matrix = None

        while True:
            ok, frame = camera.read()
            if not ok:
                raise SystemExit("Camera frame lost.")

            if args.pixels and manual_cal is None:
                h, w = frame.shape[:2]
                manual_cal = (w * 0.5, h * 0.5, 0.35 * min(w, h))

            if detector is not None:
                detected_h = aruco_calibration(cv, np, detector, frame)
                if detected_h is not None:
                    matrix = detected_h

            point = detect_ball(cv, frame, tuple(args.hsv_low), tuple(args.hsv_high))
            cmd = None
            label = "No ping-pong ball detected"

            if manual_cal is not None:
                cv.circle(frame, (round(manual_cal[0]), round(manual_cal[1])), round(manual_cal[2]), (180, 180, 60), 1)
            elif click_center is not None:
                cv.circle(frame, (round(click_center[0]), round(click_center[1])), 5, (0, 200, 255), -1)

            if point is not None:
                cv.circle(frame, (round(point[0]), round(point[1])), 10, (0, 255, 255), 2)
                plate_xy = pixel_to_plate_mm(cv, np, point, matrix, manual_cal)
                if plate_xy is None:
                    label = f"{point[0]:.0f}, {point[1]:.0f} px | click center then rim, or show ArUco 0-3"
                    tracker.reset()
                else:
                    x_mm, y_mm = plate_xy
                    if math.hypot(x_mm, y_mm) <= PLATE_RADIUS_MM * 1.05:
                        roll_deg, pitch_deg = tracker.update(x_mm, y_mm, time.monotonic())
                        cmd = format_pose_command(roll_deg, pitch_deg)
                        label = f"Ball ({x_mm:+.1f}, {y_mm:+.1f}) mm | {cmd}"
                    else:
                        tracker.reset()
                        label = f"Ball ({x_mm:+.1f}, {y_mm:+.1f}) mm | outside 90 mm plate"
            else:
                tracker.reset()

            mode_tag = "STREAM" if args.stream else ("SPACE-SEND" if port else "DRY-RUN")
            cv.putText(frame, f"[{mode_tag}] {label}", (10, 28), cv.FONT_HERSHEY_SIMPLEX, 0.52, (255, 180, 0), 2)
            cv.imshow(win_name, frame)

            key = cv.waitKey(1) & 255
            if key in (27, ord("q")):
                break
            if key == ord("r"):
                matrix = None
                manual_cal = None
                click_center = None
                tracker.reset()
            if key == ord("h") and port is not None:
                send_command(port, "HOME", False)
                last_send = time.monotonic()

            now = time.monotonic()
            if cmd and (args.stream or key == 32) and (now - last_send >= 0.05):
                if port is None:
                    print(cmd, flush=True)
                    last_send = now
                else:
                    send_command(port, cmd, args.stream)
                    last_send = now
    finally:
        if port is not None:
            port.close()
        camera.release()
        cv.destroyAllWindows()


def run_sim(kp, kd, verbose=False):
    for x_mm, y_mm in SIM_OFFSETS_MM:
        if math.hypot(x_mm, y_mm) > PLATE_RADIUS_MM:
            raise ValueError(f"Synthetic offset ({x_mm}, {y_mm}) exceeds {PLATE_RADIUS_MM} mm plate radius")
        roll_deg, pitch_deg = pd_level(x_mm, y_mm, 0.0, 0.0, kp, kd)
        cmd = format_pose_command(roll_deg, pitch_deg)
        if verbose:
            print(f"# offset=({x_mm:+.1f}, {y_mm:+.1f}) mm -> {cmd}", file=sys.stderr)
        print(cmd)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sim", action="store_true", help="run 4 synthetic 90 mm plate offsets (stdlib only)")
    parser.add_argument("--verbose", action="store_true", help="print synthetic offsets to stderr during --sim")
    parser.add_argument("--pixels", action="store_true", help="uncalibrated preview assuming frame-centered plate")
    parser.add_argument("--manual", action="store_true", help="use click calibration (center then 90 mm rim)")
    parser.add_argument(
        "--plate-px",
        nargs=3,
        type=float,
        metavar=("CX", "CY", "RADIUS_PX"),
        help="manual plate center and 90 mm rim radius in pixels",
    )
    parser.add_argument("--hsv-low", nargs=3, type=int, default=list(DEFAULT_HSV_LOW), metavar=("H", "S", "V"))
    parser.add_argument("--hsv-high", nargs=3, type=int, default=list(DEFAULT_HSV_HIGH), metavar=("H", "S", "V"))
    parser.add_argument("--kp", type=float, default=DEFAULT_KP, help="proportional gain (deg/mm)")
    parser.add_argument("--kd", type=float, default=DEFAULT_KD, help="derivative gain (deg/(mm/s))")
    parser.add_argument("--camera", type=int, default=0)
    parser.add_argument("--port", help="serial device, e.g. /dev/ttyACM0 (Space sends by default)")
    parser.add_argument("--stream", action="store_true", help="opt-in continuous 20 Hz streaming instead of Space-to-send")
    args = parser.parse_args()

    if not (math.isfinite(args.kp) and args.kp >= 0 and math.isfinite(args.kd) and args.kd >= 0):
        parser.error("kp and kd must be finite and non-negative")
    if args.plate_px is not None:
        if not all(math.isfinite(v) for v in args.plate_px) or args.plate_px[2] <= 0:
            parser.error("--plate-px RADIUS_PX must be finite and > 0")
    if args.port and (args.sim or args.pixels):
        parser.error("--port requires ArUco, --manual click, or --plate-px calibration (not --sim or --pixels)")

    if args.sim:
        run_sim(args.kp, args.kd, verbose=args.verbose)
    else:
        live(args)


if __name__ == "__main__":
    main()
