"""AR-6S webcam hover preview. --sim needs only Python 3. No automatic motion."""
import argparse
import math
import sys
import time

# Replace with measured marker centers in ID order. +X right, +Y forward.
# CAD-matched AR-6S default bench geometry uses --shoulder-mm 88 (matching
# cad/ar6s/02_turret_shoulder_yoke.stl).
WORLD_CORNERS_MM = [(-100, 80), (100, 80), (100, 240), (-100, 240)]
LIMITS = [(20, 160), (30, 150), (20, 160), (20, 160), (20, 160), (40, 120)]


def hover(x, y, shoulder_height):
    """Elbow-up IK. Assumed horn zeros match the site. Verify on a bench first."""
    pitch = math.radians(-60)
    wx = math.hypot(x, y) - 100 * math.cos(pitch)
    wz = 40 - shoulder_height - 100 * math.sin(pitch)
    cosine = (wx**2 + wz**2 - 130**2 - 120**2) / (2 * 130 * 120)
    if not -1 <= cosine <= 1:
        return None
    bend = math.acos(cosine)
    upper = math.atan2(wz, wx) + math.atan2(120 * math.sin(bend), 130 + 120 * cosine)
    angles = [90 + math.degrees(math.atan2(x, y)), 30 + math.degrees(upper),
              20 + math.degrees(bend), 90 + math.degrees(pitch - upper + bend), 90, 90]
    if not all(lo <= a <= hi for a, (lo, hi) in zip(angles, LIMITS)):
        return None
    return "J," + ",".join(str(round(a)) for a in angles)


def calibration(cv, np, detector, frame):
    if detector is None:
        return None
    corners, ids, _ = detector.detectMarkers(cv.cvtColor(frame, cv.COLOR_BGR2GRAY))
    if ids is None:
        return None
    centers = {}
    for n, points in zip(ids.flatten(), corners):
        if n in centers:
            return None
        centers[n] = points.reshape(4, 2).mean(axis=0)
    if not all(i in centers for i in range(4)):
        return None
    src = np.float32([centers[i] for i in range(4)])
    if not cv.isContourConvex(src) or cv.contourArea(src) <= 0:
        return None
    return cv.getPerspectiveTransform(src, np.float32(WORLD_CORNERS_MM))


def detect(cv, frame, model):
    if model is not None:
        boxes = model.predict(frame, imgsz=640, conf=0.5, verbose=False)[0].boxes
        if len(boxes):
            left, top, right, bottom = boxes.xyxy[0].cpu().tolist()
            return (left + right) / 2, (top + bottom) / 2
        return None
    # Starting thresholds for a green block. Tune under actual bench lighting.
    mask = cv.inRange(cv.cvtColor(frame, cv.COLOR_BGR2HSV), (35, 75, 60), (85, 255, 255))
    contours, _ = cv.findContours(mask, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE)
    if contours:
        m = cv.moments(max(contours, key=cv.contourArea))
        if m["m00"] > 200:
            return m["m10"] / m["m00"], m["m01"] / m["m00"]
    return None


def point_command(cv, np, matrix, point, height):
    xy = cv.perspectiveTransform(np.float32([[point]]), matrix)[0, 0]
    x, y = map(float, xy)
    inside = cv.pointPolygonTest(np.float32(WORLD_CORNERS_MM), (x, y), False) >= 0
    cmd = hover(x, y, height) if inside else None
    return f"{x:.1f}, {y:.1f} mm", cmd


def live(args):
    import cv2 as cv
    import numpy as np

    detector = model = port = None
    if not args.pixels:
        ar = cv.aruco
        detector = ar.ArucoDetector(ar.getPredefinedDictionary(ar.DICT_4X4_50))
    if args.yolo:
        from ultralytics import YOLO
        model = YOLO("yolov8n.pt")
    camera = cv.VideoCapture(args.camera)
    try:
        if not camera.isOpened():
            raise SystemExit("Camera unavailable. Use --sim to test without hardware.")
        if args.port:
            import serial
            port = serial.Serial(args.port, 115200, timeout=0.5, write_timeout=1)
            time.sleep(3.5)
            port.reset_input_buffer()
            port.write(b"STATUS\n")
            if not port.readline().startswith(b"P,"):
                raise SystemExit("Controller did not answer STATUS. Check READY and baud.")
        last = 0.0
        while True:
            ok, frame = camera.read()
            if not ok:
                raise SystemExit("Camera frame lost.")
            matrix = calibration(cv, np, detector, frame)
            point = detect(cv, frame, model)
            cmd = None
            label = "No target"
            if point is not None:
                cv.circle(frame, tuple(map(round, point)), 9, (0, 255, 255), 2)
                label = f"{point[0]:.0f}, {point[1]:.0f} px | need IDs 0-3"
                if matrix is not None:
                    label, cmd = point_command(cv, np, matrix, point, args.shoulder_mm or 0)
                    label += " | " + (cmd or "outside limits")
            cv.putText(frame, label, (10, 28), cv.FONT_HERSHEY_SIMPLEX, 0.55, (255, 160, 0), 2)
            cv.imshow("Hover | Q quit | Space send one pose if port enabled", frame)
            key = cv.waitKey(1) & 255
            if key in (27, ord("q")):
                break
            if cmd and time.monotonic() - last >= 0.2:
                if port is None or key == 32:
                    print(cmd, flush=True)
                    last = time.monotonic()
                    if port is not None:
                        port.write((cmd + "\n").encode("ascii"))
                        if port.readline().strip() != b"OK":
                            raise SystemExit("No OK from controller. Check servo power and serial.")
    finally:
        if port is not None:
            port.close()
        camera.release()
        cv.destroyAllWindows()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sim", action="store_true", help="synthetic targets, no imports or devices")
    parser.add_argument("--pixels", action="store_true", help="preview pixels without ArUco")
    parser.add_argument("--yolo", action="store_true", help="optional Ultralytics detector instead of HSV")
    parser.add_argument("--camera", type=int, default=0)
    parser.add_argument(
        "--shoulder-mm",
        type=float,
        help="measured shoulder axis above desk (CAD default: --shoulder-mm 88, matching cad/ar6s/02_turret_shoulder_yoke.stl)",
    )
    parser.add_argument("--port", help="enable manual Space sends, e.g. /dev/ttyACM0")
    args = parser.parse_args()
    if args.port and (args.sim or args.pixels or args.shoulder_mm is None):
        parser.error("--port requires camera calibration and measured --shoulder-mm")
    if args.shoulder_mm is not None and not (math.isfinite(args.shoulder_mm) and args.shoulder_mm >= 0):
        parser.error("invalid shoulder height")
    if args.sim:
        for x, y in [(-60, 180), (0, 160), (60, 180), (0, 220)]:
            cmd = hover(x, y, args.shoulder_mm or 0)
            if cmd:
                print(cmd)
            else:
                print(f"Out of range at {x}, {y}", file=sys.stderr)
    else:
        live(args)


if __name__ == "__main__":
    main()
