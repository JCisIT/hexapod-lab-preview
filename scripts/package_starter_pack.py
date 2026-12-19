#!/usr/bin/env python3
"""Build a clean, email- and download-friendly starter pack zip for Taedyn."""
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent.parent
OUT_ZIP = ROOT / "dist" / "Taedyn-Hexapod-Starter-Pack.zip"
PREFIX = "Taedyn-Hexapod-Starter-Pack"

FILES = [
    ("docs/Taedyn-Hexapod-Quickstart.pdf", "00-START-HERE-Quickstart.pdf"),
    ("docs/taedyn-agent-prompt.md", "01-PASTE-INTO-YOUR-AGENT-Prompt.md"),
    ("AGENT_SYNC.md", "02-AGENT_SYNC.md"),
    ("docs/north-star.md", "03-EE-North-Star.md"),
    ("docs/bom/ar6s-cost-sheets.md", "04-Cost-Sheets/ar6s-cost-sheets.md"),
    ("docs/bom/ar6s-bom.csv", "04-Cost-Sheets/ar6s-bom.csv"),
    ("docs/bom/hex6p-cost-sheets.md", "04-Cost-Sheets/hex6p-cost-sheets.md"),
    ("docs/bom/hex6p-bom.csv", "04-Cost-Sheets/hex6p-bom.csv"),
    ("cad/ar6s/ASSEMBLY.md", "05-3D-Print-Files-AR6S/ASSEMBLY.md"),
    ("cad/ar6s/PRINT_MANIFEST.json", "05-3D-Print-Files-AR6S/PRINT_MANIFEST.json"),
    ("cad/ar6s/ar6s_parametric.scad", "05-3D-Print-Files-AR6S/ar6s_parametric.scad"),
    ("cad/hex6p/ASSEMBLY.md", "06-3D-Print-Files-HEX6P/ASSEMBLY.md"),
    ("cad/hex6p/PRINT_MANIFEST.json", "06-3D-Print-Files-HEX6P/PRINT_MANIFEST.json"),
    ("cad/hex6p/hex6p_parametric.scad", "06-3D-Print-Files-HEX6P/hex6p_parametric.scad"),
    ("firmware/arm_controller/arm_controller.ino", "07-Firmware/arm_controller/arm_controller.ino"),
    ("firmware/stewart_controller/stewart_controller.ino", "07-Firmware/stewart_controller/stewart_controller.ino"),
    ("vision/laptop_vision_bridge.py", "08-Zero-Pi-Vision/laptop_vision_bridge.py"),
    ("vision/stewart_ball_bridge.py", "08-Zero-Pi-Vision/stewart_ball_bridge.py"),
]


def main() -> None:
    OUT_ZIP.parent.mkdir(parents=True, exist_ok=True)
    entries = list(FILES)
    for stl in sorted((ROOT / "cad" / "ar6s").glob("*.stl")):
        entries.append((f"cad/ar6s/{stl.name}", f"05-3D-Print-Files-AR6S/{stl.name}"))
    for stl in sorted((ROOT / "cad" / "hex6p").glob("*.stl")):
        entries.append((f"cad/hex6p/{stl.name}", f"06-3D-Print-Files-HEX6P/{stl.name}"))

    with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for src_rel, dst_rel in entries:
            src = ROOT / src_rel
            if not src.is_file():
                raise FileNotFoundError(f"Missing required starter pack file: {src_rel}")
            zf.write(src, f"{PREFIX}/{dst_rel}")

    with zipfile.ZipFile(OUT_ZIP, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise RuntimeError(f"Corrupt zip entry: {bad}")
        names = zf.namelist()

    size_kb = OUT_ZIP.stat().st_size / 1024
    print(f"Built {OUT_ZIP.relative_to(ROOT)} ({len(names)} files, {size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
