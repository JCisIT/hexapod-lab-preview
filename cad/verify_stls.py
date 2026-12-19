#!/usr/bin/env python3
"""Strict binary STL 2-manifold verifier & PRINT_MANIFEST.json generator.

Checks every generated STL in cad/ar6s/ and cad/hex6p/ using pure Python 3 stdlib:
  - Binary length exact match (84 + 50 * N)
  - 0 degenerate triangles (area <= 1e-8 mm^2 or repeated vertices)
  - 0 open boundary edges (every directed edge (u, v) has opposite (v, u))
  - 0 non-manifold edges (every directed edge (u, v) appears exactly once)
  - Positive signed mesh volume (outward normals)
"""

from __future__ import annotations

import json
import math
import struct
import sys
from pathlib import Path
from typing import Any, Dict, List, Tuple

INV_QUANT = 10000.0

BUILD_SPECS: List[Dict[str, Any]] = [
    {
        "build": "ar6s",
        "name": "AR-6S Serial Robot Arm",
        "scadFile": "cad/ar6s/ar6s_parametric.scad",
        "assemblyGuide": "cad/ar6s/ASSEMBLY.md",
        "bedMinMm": [220, 220],
        "slicer": {
            "layerMm": 0.20,
            "walls": 4,
            "infillPct": 25,
            "material": "PLA+ or PETG",
        },
        "parts": [
            {
                "id": "01_base_pedestal",
                "name": "Base Pedestal",
                "file": "cad/ar6s/01_base_pedestal.stl",
                "printQty": 1,
                "notes": "Ø120 mm base, 12 mm flange + Ø44 mm 608ZZ collar (22 mm H), Ø22.2 mm bore, 4x M4 clamp, 4x M3 lazy-Susan, wire slot.",
            },
            {
                "id": "02_turret_shoulder_yoke",
                "name": "Turret Shoulder Yoke",
                "file": "cad/ar6s/02_turret_shoulder_yoke.stl",
                "printQty": 1,
                "notes": "Shoulder axis at Z = 88 mm above desk (22+8+58 mm). 40.5x20.5 mm DS3225 pocket + Ø22.2 mm 608ZZ idler bore.",
            },
            {
                "id": "03_upper_arm_130mm",
                "name": "Upper Arm Link (130 mm)",
                "file": "cad/ar6s/03_upper_arm_130mm.stl",
                "printQty": 1,
                "notes": "130.0 mm C-to-C (162x34x16 mm), 3 truss cutouts, Ø6.2 mm bores + 4x M2.5 horn bolt patterns & 25T seats.",
            },
            {
                "id": "04_forearm_120mm",
                "name": "Forearm Link (120 mm)",
                "file": "cad/ar6s/04_forearm_120mm.stl",
                "printQty": 1,
                "notes": "120.0 mm C-to-C (150x30x14 mm), 2 truss cutouts, elbow 25T horn mount + 40.5x20.5 mm MG996R wrist pocket.",
            },
            {
                "id": "05_wrist_clevis",
                "name": "Wrist Pitch/Roll Clevis",
                "file": "cad/ar6s/05_wrist_clevis.stl",
                "printQty": 1,
                "notes": "48x32x24 mm U-clevis with 23.0x12.5 mm MG90D roll pocket, 2x M2.5 horn mount holes, and Ø3.2 mm M3 wrist pivot bores.",
            },
            {
                "id": "06_gripper_body",
                "name": "Parallel Gripper Body",
                "file": "cad/ar6s/06_gripper_body.stl",
                "printQty": 1,
                "notes": "64x42x16 mm housing, central 23.0x12.5 mm MG90D bay, 4x Ø3.2 mm parallel linkage pivots (9 mm spacing), wrist flange holes.",
            },
            {
                "id": "07_gripper_jaw_pair",
                "name": "Gripper Jaw Pair (Left + Right)",
                "file": "cad/ar6s/07_gripper_jaw_pair.stl",
                "printQty": 1,
                "notes": "Left + right 68x18x10 mm stepped serrated jaws separated by 12 mm on bed; Ø3.2 mm parallel-bar linkage holes.",
            },
            {
                "id": "08_electronics_tray",
                "name": "Bench Electronics Tray",
                "file": "cad/ar6s/08_electronics_tray.stl",
                "printQty": 1,
                "notes": "136x96x18 mm tray, UNO R4 & PCA9685 (55.9x19.1 mm) mounting patterns, Ø12.2 mm front 10A E-stop switch hole.",
            },
        ],
    },
    {
        "build": "hex6p",
        "name": "HEX-6P Rotary Stewart Platform",
        "scadFile": "cad/hex6p/hex6p_parametric.scad",
        "assemblyGuide": "cad/hex6p/ASSEMBLY.md",
        "bedMinMm": [256, 256],
        "slicer": {
            "layerMm": 0.20,
            "walls": 4,
            "infillPct": 25,
            "material": "PLA+ or PETG",
        },
        "parts": [
            {
                "id": "01_base_hex_plate",
                "name": "Hexagonal Base Plate",
                "file": "cad/hex6p/01_base_hex_plate.stl",
                "printQty": 1,
                "notes": "R_circum 138 mm (239 mm flat-to-flat, 8 mm thick), 6x servo bracket bolt clusters (horn at R=125 mm, 60*i+-18 deg), Ø74 mm center cutout, 6x M4 foot holes, UNO/PCA9685 pattern.",
            },
            {
                "id": "02_top_motion_plate",
                "name": "Hexagonal Top Motion Plate",
                "file": "cad/hex6p/02_top_motion_plate.stl",
                "printQty": 1,
                "notes": "R_circum 100 mm, 6 mm deck + 4 mm ball-retaining lip rim, 6x M3 clevis anchors at R=90 mm (60*i-+18 deg), 20x20 mm BNO085 IMU pattern, weight cutouts.",
            },
            {
                "id": "03_servo_mount_bracket",
                "name": "Rotary Servo Mount Bracket",
                "file": "cad/hex6p/03_servo_mount_bracket.stl",
                "printQty": 6,
                "notes": "54x28x46 mm gusseted bracket, 40.5x20.5 mm DS3218/MG996R bay, 4x M3 flange holes, 2x M3 base feet.",
            },
            {
                "id": "04_servo_horn_25mm",
                "name": "Reinforced 25 mm Servo Horn",
                "file": "cad/hex6p/04_servo_horn_25mm.stl",
                "printQty": 6,
                "notes": "Exact 25.0 mm C-to-C horn (14x6 mm), Ø6.0 mm spline collar, 4x M2.5 tie-down holes, Ø3.2 mm M3 ball-link pin bore.",
            },
            {
                "id": "05_rod_end_clevis_spacer",
                "name": "Rod-End Clevis Standoff Spacer",
                "file": "cad/hex6p/05_rod_end_clevis_spacer.stl",
                "printQty": 12,
                "notes": "Ø10.0 mm OD, Ø3.3 mm M3 bore, 8.0 mm tall standoff giving +-25 deg rod-end articulation clearance.",
            },
            {
                "id": "06_base_leg_foot",
                "name": "Hex Base Riser Foot",
                "file": "cad/hex6p/06_base_leg_foot.stl",
                "printQty": 6,
                "notes": "32.0 mm tall tapered riser (Ø24 mm base to Ø16 mm top), Ø4.2 mm center M4 bore for under-plate electronics clearance.",
            },
        ],
    },
]


def quantize_vertex(v: Tuple[float, float, float]) -> Tuple[int, int, int]:
    return (
        int(round(v[0] * INV_QUANT)),
        int(round(v[1] * INV_QUANT)),
        int(round(v[2] * INV_QUANT)),
    )


def inspect_binary_stl(stl_path: Path) -> Dict[str, Any]:
    data = stl_path.read_bytes()
    if len(data) < 84:
        raise ValueError(f"{stl_path}: file too small ({len(data)} bytes)")
    n_tris = struct.unpack_from("<I", data, 80)[0]
    expected_len = 84 + 50 * n_tris
    if len(data) != expected_len:
        raise ValueError(
            f"{stl_path}: length mismatch {len(data)} != expected {expected_len} (n_tris={n_tris})"
        )
    if n_tris == 0:
        raise ValueError(f"{stl_path}: 0 triangles")

    min_x = min_y = min_z = float("inf")
    max_x = max_y = max_z = float("-inf")

    signed_vol_6 = 0.0
    surface_area = 0.0
    degenerate = 0
    directed_counts: Dict[Tuple[Tuple[int, int, int], Tuple[int, int, int]], int] = {}

    offset = 84
    tri_struct = struct.Struct("<12fH")
    for _ in range(n_tris):
        vals = tri_struct.unpack_from(data, offset)
        offset += 50
        v0 = (vals[3], vals[4], vals[5])
        v1 = (vals[6], vals[7], vals[8])
        v2 = (vals[9], vals[10], vals[11])

        for vx, vy, vz in (v0, v1, v2):
            if vx < min_x:
                min_x = vx
            if vy < min_y:
                min_y = vy
            if vz < min_z:
                min_z = vz
            if vx > max_x:
                max_x = vx
            if vy > max_y:
                max_y = vy
            if vz > max_z:
                max_z = vz

        ux, uy, uz = v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]
        vx, vy, vz = v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]
        cx = uy * vz - uz * vy
        cy = uz * vx - ux * vz
        cz = ux * vy - uy * vx
        area = 0.5 * math.sqrt(cx * cx + cy * cy + cz * cz)
        surface_area += area

        # Signed tetrahedron volume * 6
        signed_vol_6 += (
            v0[0] * (v1[1] * v2[2] - v1[2] * v2[1])
            - v0[1] * (v1[0] * v2[2] - v1[2] * v2[0])
            + v0[2] * (v1[0] * v2[1] - v1[1] * v2[0])
        )

        q0 = quantize_vertex(v0)
        q1 = quantize_vertex(v1)
        q2 = quantize_vertex(v2)
        if area <= 1e-8 or q0 == q1 or q1 == q2 or q2 == q0:
            degenerate += 1

        for a, b in ((q0, q1), (q1, q2), (q2, q0)):
            directed_counts[(a, b)] = directed_counts.get((a, b), 0) + 1

    non_manifold_edges = 0
    boundary_edges = 0
    for (u, v), cnt in directed_counts.items():
        if cnt != 1:
            non_manifold_edges += 1
        if directed_counts.get((v, u), 0) != 1:
            boundary_edges += 1

    vol_cm3 = (signed_vol_6 / 6.0) / 1000.0
    area_cm2 = surface_area / 100.0
    bbox = [
        round(max_x - min_x, 2),
        round(max_y - min_y, 2),
        round(max_z - min_z, 2),
    ]

    # Estimate printed filament mass (PLA+ 1.24 g/cm3, 4 walls ~ 0.11 cm shell + 25% gyroid infill)
    shell_vol_cm3 = min(vol_cm3, area_cm2 * 0.105)
    infill_vol_cm3 = max(0.0, vol_cm3 - shell_vol_cm3) * 0.25
    effective_plastic_cm3 = shell_vol_cm3 + infill_vol_cm3
    mass_g = effective_plastic_cm3 * 1.24

    # Estimate print time (0.20 mm layers, ~3.4 cm3/hr extrusion + layer-change travel overhead)
    layers = max(1.0, bbox[2] / 0.20)
    print_minutes = max(8, int(round(effective_plastic_cm3 * 2.15 + layers * 0.08)))

    manifold_ok = (
        degenerate == 0
        and boundary_edges == 0
        and non_manifold_edges == 0
        and vol_cm3 > 0.0
    )

    return {
        "triangles": n_tris,
        "bboxMm": bbox,
        "volumeCm3": round(vol_cm3, 2),
        "massEachG": round(mass_g, 1),
        "printMinutesEach": print_minutes,
        "degenerate": degenerate,
        "boundaryEdges": boundary_edges,
        "nonManifoldEdges": non_manifold_edges,
        "manifold": manifold_ok,
    }


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    all_passed = True

    print(
        f"{'Build':<7} {'Part':<30} {'Qty':>3} {'Tris':>6} {'BBox (mm)':<21} "
        f"{'Vol(cm3)':>8} {'Mass(g)':>8} {'Time':>6} {'Deg':>4} {'Bnd':>4} {'Nmf':>4} {'Status':<6}"
    )
    print("-" * 124)

    for spec in BUILD_SPECS:
        build_id = spec["build"]
        manifest_parts: List[Dict[str, Any]] = []
        total_printed_parts = 0
        total_mass_g = 0.0
        total_vol_cm3 = 0.0
        total_minutes = 0

        for pinfo in spec["parts"]:
            stl_path = repo_root / pinfo["file"]
            if not stl_path.exists():
                print(f"{build_id:<7} {pinfo['id']:<30} MISSING FILE: {stl_path}")
                all_passed = False
                continue

            stats = inspect_binary_stl(stl_path)
            qty = pinfo["printQty"]
            mass_total = round(stats["massEachG"] * qty, 1)
            time_total = stats["printMinutesEach"] * qty

            total_printed_parts += qty
            total_mass_g += mass_total
            total_vol_cm3 += stats["volumeCm3"] * qty
            total_minutes += time_total

            status = "PASS" if stats["manifold"] else "FAIL"
            if not stats["manifold"]:
                all_passed = False

            bbox_str = f"{stats['bboxMm'][0]:.1f}x{stats['bboxMm'][1]:.1f}x{stats['bboxMm'][2]:.1f}"
            print(
                f"{build_id:<7} {pinfo['id']:<30} {qty:>3} {stats['triangles']:>6} {bbox_str:<21} "
                f"{stats['volumeCm3']:>8.2f} {mass_total:>8.1f} {time_total:>5d}m "
                f"{stats['degenerate']:>4d} {stats['boundaryEdges']:>4d} {stats['nonManifoldEdges']:>4d} {status:<6}"
            )

            manifest_parts.append(
                {
                    "id": pinfo["id"],
                    "name": pinfo["name"],
                    "file": pinfo["file"],
                    "printQty": qty,
                    "triangles": stats["triangles"],
                    "bboxMm": stats["bboxMm"],
                    "volumeCm3": stats["volumeCm3"],
                    "massEachG": stats["massEachG"],
                    "massTotalG": mass_total,
                    "printMinutesEach": stats["printMinutesEach"],
                    "printMinutesTotal": time_total,
                    "manifold": stats["manifold"],
                    "notes": pinfo["notes"],
                }
            )

        manifest = {
            "build": build_id,
            "name": spec["name"],
            "scadFile": spec["scadFile"],
            "assemblyGuide": spec["assemblyGuide"],
            "bedMinMm": spec["bedMinMm"],
            "slicer": spec["slicer"],
            "totals": {
                "uniqueFiles": len(manifest_parts),
                "totalPrintedParts": total_printed_parts,
                "totalMassG": round(total_mass_g, 1),
                "totalVolumeCm3": round(total_vol_cm3, 2),
                "totalPrintMinutes": total_minutes,
            },
            "parts": manifest_parts,
        }

        manifest_path = repo_root / "cad" / build_id / "PRINT_MANIFEST.json"
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        print("-" * 124)
        print(
            f"[{build_id.upper()} TOTAL] files={len(manifest_parts)}, printed_parts={total_printed_parts}, "
            f"solid_vol={total_vol_cm3:.2f} cm3, est_mass={total_mass_g:.1f} g, est_time={total_minutes} min -> {manifest_path.relative_to(repo_root)}"
        )
        print()

    if not all_passed:
        print("VERIFICATION FAILED: One or more STLs failed watertight 2-manifold checks.", file=sys.stderr)
        sys.exit(1)

    print("ALL 14 STLs PASSED 100% WATERTIGHT 2-MANIFOLD VERIFICATION!")


if __name__ == "__main__":
    main()
