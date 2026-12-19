#!/usr/bin/env python3
"""Parametric pure-Python STL generator for AR-6S and HEX-6P.

Generates 14 watertight 2-manifold binary STL files (8 for AR-6S, 6 for HEX-6P)
using only the Python 3 standard library. Geometry is constructed via conformal
2.5D polygon-with-holes ear-clipping triangulation, conformal multi-tier Z
stacking, conformal multi-axis panel stitching, and closed-shell revolution.
"""

from __future__ import annotations

import math
import struct
from pathlib import Path
from typing import Dict, Iterable, List, Sequence, Tuple

Vec2 = Tuple[float, float]
Vec3 = Tuple[float, float, float]
TriIdx = Tuple[int, int, int]

QUANT_MM = 1e-4
INV_QUANT = 10000.0
CIRCLE_SEGMENTS = 32


def q1(v: float) -> float:
    return round(v * INV_QUANT) / INV_QUANT


def q2(p: Vec2) -> Vec2:
    return (q1(p[0]), q1(p[1]))


def q3(p: Vec3) -> Vec3:
    return (q1(p[0]), q1(p[1]), q1(p[2]))


def signed_area_2d(poly: Sequence[Vec2]) -> float:
    s = 0.0
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i + 1) % n]
        s += x1 * y2 - x2 * y1
    return 0.5 * s


def ensure_ccw(poly: Sequence[Vec2]) -> List[Vec2]:
    pts = [q2(p) for p in poly]
    if signed_area_2d(pts) < 0.0:
        pts.reverse()
    return pts


def ensure_cw(poly: Sequence[Vec2]) -> List[Vec2]:
    pts = [q2(p) for p in poly]
    if signed_area_2d(pts) > 0.0:
        pts.reverse()
    return pts


def clean_loop(poly: Sequence[Vec2]) -> List[Vec2]:
    """Remove duplicate consecutive quantized points and collinear mid-points."""
    out: List[Vec2] = []
    for p in poly:
        qp = q2(p)
        if not out or out[-1] != qp:
            out.append(qp)
    if len(out) > 1 and out[0] == out[-1]:
        out.pop()
    return out


def circle_pts(
    cx: float,
    cy: float,
    r: float,
    n: int = CIRCLE_SEGMENTS,
    ccw: bool = True,
    phase: float = 0.0,
) -> List[Vec2]:
    pts: List[Vec2] = []
    for i in range(n):
        a = phase + (2.0 * math.pi * i / n) * (1.0 if ccw else -1.0)
        pts.append(q2((cx + r * math.cos(a), cy + r * math.sin(a))))
    return clean_loop(pts)


def rect_pts(
    x0: float, y0: float, x1: float, y1: float, ccw: bool = True
) -> List[Vec2]:
    pts = [q2((x0, y0)), q2((x1, y0)), q2((x1, y1)), q2((x0, y1))]
    return ensure_ccw(pts) if ccw else ensure_cw(pts)


def rounded_rect_pts(
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    r: float,
    arc_segs: int = 6,
    ccw: bool = True,
) -> List[Vec2]:
    r = min(r, 0.49 * (x1 - x0), 0.49 * (y1 - y0))
    if r <= 1e-4:
        return rect_pts(x0, y0, x1, y1, ccw=ccw)
    corners = [
        (x1 - r, y1 - r, 0.0, 0.5 * math.pi),
        (x0 + r, y1 - r, 0.5 * math.pi, math.pi),
        (x0 + r, y0 + r, math.pi, 1.5 * math.pi),
        (x1 - r, y0 + r, 1.5 * math.pi, 2.0 * math.pi),
    ]
    pts: List[Vec2] = []
    for cx, cy, a0, a1 in corners:
        for i in range(arc_segs + 1):
            a = a0 + (a1 - a0) * (i / arc_segs)
            pts.append(q2((cx + r * math.cos(a), cy + r * math.sin(a))))
    pts = clean_loop(pts)
    return ensure_ccw(pts) if ccw else ensure_cw(pts)


def stadium_pts(
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    r: float,
    arc_segs: int = 12,
    ccw: bool = True,
) -> List[Vec2]:
    """Stadium connecting center points (x0, y0) and (x1, y1) with radius r."""
    dx = x1 - x0
    dy = y1 - y0
    base_ang = math.atan2(dy, dx)
    pts: List[Vec2] = []
    # Half-circle around (x1, y1)
    for i in range(arc_segs + 1):
        a = base_ang - 0.5 * math.pi + math.pi * (i / arc_segs)
        pts.append(q2((x1 + r * math.cos(a), y1 + r * math.sin(a))))
    # Half-circle around (x0, y0)
    for i in range(arc_segs + 1):
        a = base_ang + 0.5 * math.pi + math.pi * (i / arc_segs)
        pts.append(q2((x0 + r * math.cos(a), y0 + r * math.sin(a))))
    pts = clean_loop(pts)
    return ensure_ccw(pts) if ccw else ensure_cw(pts)


def hex_pts(
    r_circum: float, rot_deg: float = 30.0, ccw: bool = True
) -> List[Vec2]:
    pts: List[Vec2] = []
    for i in range(6):
        a = math.radians(rot_deg + 60.0 * i)
        pts.append(q2((r_circum * math.cos(a), r_circum * math.sin(a))))
    return ensure_ccw(pts) if ccw else ensure_cw(pts)


def cross2(a: Vec2, b: Vec2, c: Vec2) -> float:
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def dot2(a: Vec2, b: Vec2, c: Vec2) -> float:
    return (b[0] - a[0]) * (c[0] - a[0]) + (b[1] - a[1]) * (c[1] - a[1])


def point_in_or_on_tri(p: Vec2, a: Vec2, b: Vec2, c: Vec2, eps: float = 1e-9) -> bool:
    c1 = cross2(a, b, p)
    c2 = cross2(b, c, p)
    c3 = cross2(c, a, p)
    return c1 >= -eps and c2 >= -eps and c3 >= -eps


def on_segment(a: Vec2, b: Vec2, p: Vec2, eps: float = 1e-8) -> bool:
    if abs(cross2(a, b, p)) > eps * (math.hypot(b[0] - a[0], b[1] - a[1]) + 1.0):
        return False
    return (
        min(a[0], b[0]) - eps <= p[0] <= max(a[0], b[0]) + eps
        and min(a[1], b[1]) - eps <= p[1] <= max(a[1], b[1]) + eps
    )


def segments_intersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2, eps: float = 1e-9) -> bool:
    """Return True if closed segments [a,b] and [c,d] intersect (proper or improper)."""
    if (
        max(a[0], b[0]) < min(c[0], d[0]) - eps
        or max(c[0], d[0]) < min(a[0], b[0]) - eps
        or max(a[1], b[1]) < min(c[1], d[1]) - eps
        or max(c[1], d[1]) < min(a[1], b[1]) - eps
    ):
        return False
    d1 = cross2(a, b, c)
    d2 = cross2(a, b, d)
    d3 = cross2(c, d, a)
    d4 = cross2(c, d, b)
    if ((d1 > eps and d2 < -eps) or (d1 < -eps and d2 > eps)) and (
        (d3 > eps and d4 < -eps) or (d3 < -eps and d4 > eps)
    ):
        return True
    if abs(d1) <= eps and on_segment(a, b, c, eps):
        return True
    if abs(d2) <= eps and on_segment(a, b, d, eps):
        return True
    if abs(d3) <= eps and on_segment(c, d, a, eps):
        return True
    if abs(d4) <= eps and on_segment(c, d, b, eps):
        return True
    return False


def in_left_cone(prev_p: Vec2, curr_p: Vec2, next_p: Vec2, target: Vec2) -> bool:
    """Check if direction curr_p -> target lies strictly on the LEFT (solid) side of prev_p -> curr_p -> next_p."""
    turn = cross2(prev_p, curr_p, next_p)
    c1 = cross2(prev_p, curr_p, target)
    c2 = cross2(curr_p, next_p, target)
    if turn >= -1e-9:
        # Convex or straight on left: target must be left of both edges
        return c1 > 1e-9 and c2 > 1e-9
    else:
        # Reflex on left (> 180 deg): target is NOT on right of both
        return not (c1 <= -1e-9 and c2 <= -1e-9)


def bridge_holes_2d(
    outer_pts: Sequence[Vec2], hole_loops: Sequence[Sequence[Vec2]]
) -> Tuple[List[Vec2], List[int]]:
    """Bridge 0..N CW holes into a CCW outer loop using exact mutually visible bridges.

    Returns (pts_table, merged_vertex_indices) where pts_table[vid] holds the exact
    2D vertex coordinates referenced by the outer and hole loops.
    """
    pts: List[Vec2] = []
    coord_to_id: Dict[Vec2, int] = {}

    def reg(p: Vec2) -> int:
        qp = q2(p)
        if qp not in coord_to_id:
            coord_to_id[qp] = len(pts)
            pts.append(qp)
        return coord_to_id[qp]

    outer = ensure_ccw(outer_pts)
    merged = [reg(p) for p in outer]

    holes = [ensure_cw(h) for h in hole_loops]
    hole_id_loops = [[reg(p) for p in h] for h in holes]

    # Sort holes rightmost max-x descending so bridges never cross unmerged holes on the right
    indexed_holes = list(enumerate(hole_id_loops))
    indexed_holes.sort(
        key=lambda item: max((pts[vid][0], pts[vid][1]) for vid in item[1]),
        reverse=True,
    )

    remaining_holes = [h for _, h in indexed_holes]
    while remaining_holes:
        h_loop = remaining_holes.pop(0)
        # Pick rightmost vertex of this hole
        hn = len(h_loop)
        m_pos = max(range(hn), key=lambda i: (pts[h_loop[i]][0], pts[h_loop[i]][1]))
        m_vid = h_loop[m_pos]
        m_pt = pts[m_vid]
        m_prev = pts[h_loop[(m_pos - 1) % hn]]
        m_next = pts[h_loop[(m_pos + 1) % hn]]

        # Collect all candidate edges for intersection tests
        all_edges: List[Tuple[int, int]] = []
        mn = len(merged)
        for i in range(mn):
            all_edges.append((merged[i], merged[(i + 1) % mn]))
        for i in range(hn):
            all_edges.append((h_loop[i], h_loop[(i + 1) % hn]))
        for rh in remaining_holes:
            rhn = len(rh)
            for i in range(rhn):
                all_edges.append((rh[i], rh[(i + 1) % rhn]))

        # Candidate vertices on merged outer loop, sorted by distance to M (preferring right side)
        candidates: List[Tuple[float, int]] = []
        for pos, p_vid in enumerate(merged):
            if p_vid == m_vid:
                continue
            p_pt = pts[p_vid]
            dist = math.hypot(p_pt[0] - m_pt[0], p_pt[1] - m_pt[1])
            bias = 0.0 if p_pt[0] >= m_pt[0] - 1e-6 else 1000.0
            candidates.append((bias + dist, pos))
        candidates.sort()

        chosen_pos = -1
        for _, pos in candidates:
            p_vid = merged[pos]
            p_pt = pts[p_vid]
            p_prev = pts[merged[(pos - 1) % mn]]
            p_next = pts[merged[(pos + 1) % mn]]

            if not in_left_cone(m_prev, m_pt, m_next, p_pt):
                continue
            if not in_left_cone(p_prev, p_pt, p_next, m_pt):
                continue

            # Check open segment (m_pt, p_pt) against all edges and vertices
            blocked = False
            for u_vid, v_vid in all_edges:
                if u_vid in (m_vid, p_vid) or v_vid in (m_vid, p_vid):
                    # Check if non-shared endpoint lies on (m_pt, p_pt)
                    other = v_vid if u_vid in (m_vid, p_vid) else u_vid
                    if other not in (m_vid, p_vid) and on_segment(m_pt, p_pt, pts[other]):
                        blocked = True
                        break
                    continue
                if segments_intersect(m_pt, p_pt, pts[u_vid], pts[v_vid]):
                    blocked = True
                    break
            if not blocked:
                chosen_pos = pos
                break

        if chosen_pos < 0:
            raise RuntimeError(
                f"Failed to find visible bridge for hole vertex {m_pt} among {len(merged)} outer vertices"
            )

        # Splice hole into merged loop at chosen_pos:
        # [..., P, M, h_{m+1}, ..., h_{m-1}, M, P, ...]
        rotated_hole = h_loop[m_pos:] + h_loop[:m_pos] + [m_vid]
        p_vid = merged[chosen_pos]
        merged = (
            merged[: chosen_pos + 1]
            + rotated_hole
            + [p_vid]
            + merged[chosen_pos + 1 :]
        )

    return pts, merged


def triangulate_polygon(
    outer_pts: Sequence[Vec2], hole_loops: Sequence[Sequence[Vec2]] = ()
) -> Tuple[List[Vec2], List[TriIdx]]:
    """Triangulate a CCW outer polygon with 0..N CW hole loops via ear clipping.

    Returns (pts_2d, triangles) and strictly asserts area conservation & boundary edge match.
    """
    outer = ensure_ccw(outer_pts)
    holes = [ensure_cw(h) for h in hole_loops]

    expected_area = signed_area_2d(outer) + sum(signed_area_2d(h) for h in holes)
    if expected_area <= 1e-6:
        raise ValueError(f"Non-positive polygon area: {expected_area}")

    pts, poly = bridge_holes_2d(outer, holes)
    n_orig_outer = len(outer)
    coord_to_id = {p: i for i, p in enumerate(pts)}

    # Build expected directed boundary edge set (outer CCW + holes CW)
    expected_edges: Dict[Tuple[int, int], int] = {}
    for loop in [outer] + holes:
        ln = len(loop)
        for i in range(ln):
            u = coord_to_id[loop[i]]
            v = coord_to_id[loop[(i + 1) % ln]]
            expected_edges[(u, v)] = expected_edges.get((u, v), 0) + 1

    tris: List[TriIdx] = []
    ring = list(poly)

    def remove_degenerate_pinches(r: List[int]) -> List[int]:
        changed = True
        while changed and len(r) >= 3:
            changed = False
            rn = len(r)
            for i in range(rn):
                a = r[(i - 1) % rn]
                b = r[i]
                c = r[(i + 1) % rn]
                if a == c:
                    # Spike a -> b -> a: collapse b and c
                    del r[i]
                    if len(r) > 0:
                        idx_c = (i) % len(r)
                        # Only remove one duplicate if len >= 3
                        if r[(i - 1) % len(r)] == r[idx_c]:
                            del r[idx_c]
                    changed = True
                    break
        return r

    ring = remove_degenerate_pinches(ring)
    max_iters = len(ring) * len(ring) + 100
    iters = 0

    while len(ring) > 3:
        iters += 1
        if iters > max_iters:
            raise RuntimeError(
                f"Ear clipping stalled with {len(ring)} vertices left (outer len={n_orig_outer})"
            )

        rn = len(ring)
        ear_found = False

        # Prefer sharpest ears / valid ears deterministically
        for i in range(rn):
            i_prev = (i - 1) % rn
            i_next = (i + 1) % rn
            va = ring[i_prev]
            vb = ring[i]
            vc = ring[i_next]

            if va == vb or vb == vc or va == vc:
                continue

            a = pts[va]
            b = pts[vb]
            c = pts[vc]
            area2 = cross2(a, b, c)
            if area2 <= 1e-8:
                continue

            # Ensure no other vertex in ring lies inside or on triangle (a, b, c)
            contains = False
            for k in range(rn):
                vk = ring[k]
                if vk == va or vk == vb or vk == vc:
                    continue
                pk = pts[vk]
                if point_in_or_on_tri(pk, a, b, c):
                    contains = True
                    break
            if contains:
                continue

            # Also check that diagonal (va, vc) does not cross any edge of current ring
            crosses = False
            for k in range(rn):
                u = ring[k]
                v = ring[(k + 1) % rn]
                if u in (va, vb, vc) or v in (va, vb, vc):
                    continue
                if segments_intersect(a, c, pts[u], pts[v]):
                    crosses = True
                    break
            if crosses:
                continue

            # Also ensure diagonal (a, c) doesn't cut across a bridge pinch at va or vc
            # by checking that midpoint of (a, c) doesn't sit on a bridge edge unless va, vc is an edge
            tris.append((va, vb, vc))
            del ring[i]
            ring = remove_degenerate_pinches(ring)
            ear_found = True
            break

        if not ear_found:
            raise RuntimeError(
                f"No ear found with {len(ring)} vertices remaining! Ring coords: {[pts[v] for v in ring[:12]]}"
            )

    if len(ring) == 3:
        va, vb, vc = ring
        if va != vb and vb != vc and va != vc:
            if cross2(pts[va], pts[vb], pts[vc]) > 1e-8:
                tris.append((va, vb, vc))

    # Strict self-check on 2D triangulation
    tri_area = sum(0.5 * cross2(pts[a], pts[b], pts[c]) for a, b, c in tris)
    if abs(tri_area - expected_area) > 1e-3:
        raise RuntimeError(
            f"Triangulation area mismatch: got {tri_area:.6f}, expected {expected_area:.6f}"
        )

    edge_counts: Dict[Tuple[int, int], int] = {}
    for a, b, c in tris:
        for u, v in ((a, b), (b, c), (c, a)):
            edge_counts[(u, v)] = edge_counts.get((u, v), 0) + 1

    uncanceled: Dict[Tuple[int, int], int] = {}
    for (u, v), cnt in edge_counts.items():
        rev = edge_counts.get((v, u), 0)
        net = cnt - rev
        if net > 0:
            uncanceled[(u, v)] = net
    if uncanceled != expected_edges:
        raise RuntimeError(
            f"2D boundary mismatch! diff={set(uncanceled.items()) ^ set(expected_edges.items())}"
        )

    return pts, tris


class MeshBuilder:
    """Accumulates 3D triangles with exact quantized vertex deduplication."""

    def __init__(self) -> None:
        self.verts: List[Vec3] = []
        self.vmap: Dict[Vec3, int] = {}
        self.tris: List[TriIdx] = []

    def add_vertex(self, p: Vec3) -> int:
        qp = q3(p)
        vid = self.vmap.get(qp)
        if vid is None:
            vid = len(self.verts)
            self.verts.append(qp)
            self.vmap[qp] = vid
        return vid

    def add_tri(self, p0: Vec3, p1: Vec3, p2: Vec3) -> None:
        i0 = self.add_vertex(p0)
        i1 = self.add_vertex(p1)
        i2 = self.add_vertex(p2)
        if i0 == i1 or i1 == i2 or i2 == i0:
            return
        v0, v1, v2 = self.verts[i0], self.verts[i1], self.verts[i2]
        ux, uy, uz = v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]
        vx, vy, vz = v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]
        cx = uy * vz - uz * vy
        cy = uz * vx - ux * vz
        cz = ux * vy - uy * vx
        if cx * cx + cy * cy + cz * cz <= 1e-16:
            return
        self.tris.append((i0, i1, i2))

    def add_quad(self, p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3) -> None:
        """Add CCW quad (p0, p1, p2, p3) split cleanly into two triangles."""
        self.add_tri(p0, p1, p2)
        self.add_tri(p0, p2, p3)

    def add_cap_z(
        self,
        outer: Sequence[Vec2],
        holes: Sequence[Sequence[Vec2]],
        z: float,
        normal_up: bool = True,
    ) -> None:
        pts2, tris2 = triangulate_polygon(outer, holes)
        z = q1(z)
        v3 = [(p[0], p[1], z) for p in pts2]
        for a, b, c in tris2:
            if normal_up:
                self.add_tri(v3[a], v3[b], v3[c])
            else:
                self.add_tri(v3[a], v3[c], v3[b])

    def add_wall_z_loop(
        self, loop: Sequence[Vec2], z0: float, z1: float
    ) -> None:
        """Extrude vertical wall from z0 to z1.

        CCW loop creates outward-facing normals; CW hole loop creates inward-facing normals.
        """
        z0, z1 = q1(z0), q1(z1)
        n = len(loop)
        for i in range(n):
            x0, y0 = q2(loop[i])
            x1, y1 = q2(loop[(i + 1) % n])
            self.add_quad((x0, y0, z0), (x1, y1, z0), (x1, y1, z1), (x0, y0, z1))

    def add_extruded_z(
        self,
        outer: Sequence[Vec2],
        holes: Sequence[Sequence[Vec2]],
        z0: float,
        z1: float,
    ) -> None:
        outer_ccw = ensure_ccw(outer)
        holes_cw = [ensure_cw(h) for h in holes]
        self.add_cap_z(outer_ccw, holes_cw, z1, normal_up=True)
        self.add_cap_z(outer_ccw, holes_cw, z0, normal_up=False)
        self.add_wall_z_loop(outer_ccw, z0, z1)
        for h in holes_cw:
            self.add_wall_z_loop(h, z0, z1)

    def add_extruded_axis(
        self,
        outer_uv: Sequence[Vec2],
        holes_uv: Sequence[Sequence[Vec2]],
        axis: str,
        s0: float,
        s1: float,
        skip_wall_edges: Iterable[Tuple[Vec2, Vec2]] = (),
        cap0: bool = True,
        cap1: bool = True,
    ) -> None:
        """Extrude 2D (u, v) profile along 'x', 'y', or 'z' with optional skipped edges.

        Mapping preserves right-handed orientation:
          axis='z': (u, v, s) -> (x=u, y=v, z=s)
          axis='x': (u, v, s) -> (x=s, y=u, z=v)  (u=y, v=z, s=x)
          axis='y': (u, v, s) -> (x=v, y=s, z=u)  (u=z, v=x, s=y)
        """
        s0, s1 = q1(s0), q1(s1)
        outer_ccw = ensure_ccw(outer_uv)
        holes_cw = [ensure_cw(h) for h in holes_uv]
        skip_set = {(q2(a), q2(b)) for a, b in skip_wall_edges}

        def to3(uv: Vec2, s: float) -> Vec3:
            u, v = q2(uv)
            if axis == "z":
                return (u, v, s)
            if axis == "x":
                return (s, u, v)
            if axis == "y":
                return (v, s, u)
            raise ValueError(axis)

        pts2, tris2 = triangulate_polygon(outer_ccw, holes_cw)
        if cap1:
            for a, b, c in tris2:
                self.add_tri(to3(pts2[a], s1), to3(pts2[b], s1), to3(pts2[c], s1))
        if cap0:
            for a, b, c in tris2:
                self.add_tri(to3(pts2[a], s0), to3(pts2[c], s0), to3(pts2[b], s0))

        for loop in [outer_ccw] + holes_cw:
            ln = len(loop)
            for i in range(ln):
                p0 = q2(loop[i])
                p1 = q2(loop[(i + 1) % ln])
                if (p0, p1) in skip_set:
                    continue
                self.add_quad(
                    to3(p0, s0), to3(p1, s0), to3(p1, s1), to3(p0, s1)
                )

    def write_binary_stl(self, path: Path, header_label: str) -> int:
        path.parent.mkdir(parents=True, exist_ok=True)
        # Never start header with "solid" so all viewers treat it as binary STL
        hdr_text = f"TAEDYN HEXAPOD.INFO {header_label} [mm]"
        hdr_bytes = hdr_text.encode("ascii", errors="replace")[:80].ljust(80, b"\x00")
        n_tris = len(self.tris)

        chunks = [hdr_bytes, struct.pack("<I", n_tris)]
        for i0, i1, i2 in self.tris:
            v0 = self.verts[i0]
            v1 = self.verts[i1]
            v2 = self.verts[i2]
            ux, uy, uz = v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]
            vx, vy, vz = v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]
            nx = uy * vz - uz * vy
            ny = uz * vx - ux * vz
            nz = ux * vy - uy * vx
            norm = math.sqrt(nx * nx + ny * ny + nz * nz)
            if norm > 0.0:
                nx /= norm
                ny /= norm
                nz /= norm
            chunks.append(
                struct.pack(
                    "<12fH",
                    nx, ny, nz,
                    v0[0], v0[1], v0[2],
                    v1[0], v1[1], v1[2],
                    v2[0], v2[1], v2[2],
                    0,
                )
            )
        path.write_bytes(b"".join(chunks))
        return n_tris


# ---------------------------------------------------------------------------
# AR-6S PART GENERATORS (8 parts)
# ---------------------------------------------------------------------------

def build_ar6s_01_base_pedestal() -> MeshBuilder:
    """Ø120 mm flange (12 mm) + Ø44 mm collar (22 mm total), Ø22.2 mm bore, M4/M3 patterns, wire slot."""
    m = MeshBuilder()
    outer_disk = circle_pts(0.0, 0.0, 60.0, n=36, ccw=True)
    collar_ccw = circle_pts(0.0, 0.0, 22.0, n=32, ccw=True)
    collar_cw = ensure_cw(collar_ccw)
    bore_cw = circle_pts(0.0, 0.0, 11.1, n=32, ccw=False)

    # 4x M4 desk clamp holes (Ø4.4 mm on Ø106 mm BCD, at 45 deg)
    m4_holes = [
        circle_pts(53.0 * math.cos(a), 53.0 * math.sin(a), 2.2, n=24, ccw=False)
        for a in [math.radians(45 + 90 * k) for k in range(4)]
    ]
    # 4x M3 lazy-Susan mount holes (Ø3.4 mm on Ø64 mm BCD, at 45 deg)
    m3_holes = [
        circle_pts(32.0 * math.cos(a), 32.0 * math.sin(a), 1.7, n=24, ccw=False)
        for a in [math.radians(45 + 90 * k) for k in range(4)]
    ]
    # Wire pass-through stadium slot at -Y (R = 32..46 mm, 14 mm wide)
    wire_slot = stadium_pts(0.0, -33.0, 0.0, -45.0, 6.0, arc_segs=8, ccw=False)

    flange_holes = m4_holes + m3_holes + [wire_slot]

    # Bottom cap Z = 0
    m.add_cap_z(outer_disk, [bore_cw] + flange_holes, 0.0, normal_up=False)
    # Flange top annulus Z = 12
    m.add_cap_z(outer_disk, [collar_cw] + flange_holes, 12.0, normal_up=True)
    # Collar top annulus Z = 22
    m.add_cap_z(collar_ccw, [bore_cw], 22.0, normal_up=True)

    # Vertical walls
    m.add_wall_z_loop(outer_disk, 0.0, 12.0)
    for h in flange_holes:
        m.add_wall_z_loop(h, 0.0, 12.0)
    m.add_wall_z_loop(collar_ccw, 12.0, 22.0)
    m.add_wall_z_loop(bore_cw, 0.0, 22.0)
    return m


def build_ar6s_02_turret_shoulder_yoke() -> MeshBuilder:
    """Turntable yoke placing shoulder axis at Z_local = 66 mm (Z = 88 mm above desk)."""
    m = MeshBuilder()

    # Base deck: Ø76 mm circular disk, Z = 0..8 mm
    # Left cheek sits at X = -23..-13, Y = -18..+18 (Z = 8..86 mm)
    # Right cheek sits at X = +13..+23, Y = -18..+18 (Z = 8..86 mm)
    deck_outer = circle_pts(0.0, 0.0, 38.0, n=36, ccw=True)
    # Center kingbolt M8 bore (Ø8.2 mm) + 4x M2.5 horn holes on Ø16 mm BCD (R = 8 mm)
    king_bore = circle_pts(0.0, 0.0, 4.1, n=24, ccw=False)
    horn_holes = [
        circle_pts(8.0 * math.cos(a), 8.0 * math.sin(a), 1.35, n=16, ccw=False)
        for a in [math.radians(45 + 90 * k) for k in range(4)]
    ]
    # 4x M3 lazy-Susan mount holes on Ø64 mm BCD at 45, 135, 225, 315 (X,Y = ±22.63 -> clear of |Y|<=18 cheeks)
    lazy_holes = [
        circle_pts(32.0 * math.cos(a), 32.0 * math.sin(a), 1.7, n=20, ccw=False)
        for a in [math.radians(45 + 90 * k) for k in range(4)]
    ]

    deck_through_holes = [king_bore] + horn_holes + lazy_holes
    left_cheek_rect_cw = rect_pts(-23.0, -18.0, -13.0, 18.0, ccw=False)
    right_cheek_rect_cw = rect_pts(13.0, -18.0, 23.0, 18.0, ccw=False)

    # Deck bottom Z = 0
    m.add_cap_z(deck_outer, deck_through_holes, 0.0, normal_up=False)
    # Deck top Z = 8 (with CW holes where cheeks rise seamlessly)
    m.add_cap_z(
        deck_outer,
        deck_through_holes + [left_cheek_rect_cw, right_cheek_rect_cw],
        8.0,
        normal_up=True,
    )
    m.add_wall_z_loop(deck_outer, 0.0, 8.0)
    for h in deck_through_holes:
        m.add_wall_z_loop(h, 0.0, 8.0)

    # Cheek (u=Y, v=Z) profile: Y = -18..+18, Z = 8..86 with rounded top arch centered at (0, 68)
    cheek_profile = [
        (-18.0, 8.0),
        (18.0, 8.0),
        (18.0, 68.0),
    ]
    for i in range(1, 16):
        a = math.pi * (i / 16.0)
        cheek_profile.append(q2((18.0 * math.cos(a), 68.0 + 18.0 * math.sin(a))))
    cheek_profile.append((-18.0, 68.0))
    cheek_profile = ensure_ccw(clean_loop(cheek_profile))

    # Skip bottom edge (Y=-18, Z=8) -> (Y=+18, Z=8) so it stitches cleanly into Z=8 deck holes!
    skip_bottom = [(q2((-18.0, 8.0)), q2((18.0, 8.0)))]

    # Left cheek (X = -23..-13): 40.5 x 20.5 mm shoulder servo pocket (DS3225 shaft at Z = 66.0)
    # Pocket Z = 35.75..76.25 (40.5 mm tall, shaft 10.25 mm from top end = Z 66.0), Y = -10.25..+10.25
    servo_pocket_uv = rect_pts(-10.25, 35.75, 10.25, 76.25, ccw=False)
    # 4x M3 servo flange holes at Y = ±5.0, Z = 31.75 & 80.25 (48.5 mm span)
    servo_m3_uv = [
        circle_pts(yc, zc, 1.65, n=16, ccw=False)
        for yc in (-5.0, 5.0)
        for zc in (31.75, 80.25)
    ]
    m.add_extruded_axis(
        cheek_profile,
        [servo_pocket_uv] + servo_m3_uv,
        axis="x",
        s0=-23.0,
        s1=-13.0,
        skip_wall_edges=skip_bottom,
    )

    # Right cheek (X = +13..+23): Ø22.2 mm 608ZZ idler bearing bore at (Y = 0, Z = 66.0)
    idler_bore_uv = circle_pts(0.0, 66.0, 11.1, n=32, ccw=False)
    m.add_extruded_axis(
        cheek_profile,
        [idler_bore_uv],
        axis="x",
        s0=13.0,
        s1=23.0,
        skip_wall_edges=skip_bottom,
    )
    return m


def build_ar6s_03_upper_arm_130mm() -> MeshBuilder:
    """Exact 130.0 mm C-to-C link (162 x 34 x 16 mm) with truss cutouts & 25T horn seats."""
    m = MeshBuilder()

    # Outer contour: R=16 ends at X=±65.0 (total X = -81..+81 = 162.0 mm),
    # waist flares smoothly to ±17.0 mm (34.0 mm total width) along central truss.
    outer: List[Vec2] = []
    # Right end arc centered at (+65, 0), R = 16, -90..+90 deg
    for i in range(17):
        a = -0.5 * math.pi + math.pi * (i / 16.0)
        outer.append(q2((65.0 + 16.0 * math.cos(a), 16.0 * math.sin(a))))
    outer.extend([q2((46.0, 17.0)), q2((-46.0, 17.0))])
    # Left end arc centered at (-65, 0), R = 16, +90..+270 deg
    for i in range(17):
        a = 0.5 * math.pi + math.pi * (i / 16.0)
        outer.append(q2((-65.0 + 16.0 * math.cos(a), 16.0 * math.sin(a))))
    outer.extend([q2((-46.0, -17.0)), q2((46.0, -17.0))])
    outer = ensure_ccw(clean_loop(outer))

    # 3 lightening truss holes across X = -44..+44 (rounded triangular / stadium cutouts)
    truss_holes = [
        rounded_rect_pts(-43.0, -9.5, -19.0, 9.5, 4.0, arc_segs=4, ccw=False),
        rounded_rect_pts(-12.0, -9.5, 12.0, 9.5, 4.0, arc_segs=4, ccw=False),
        rounded_rect_pts(19.0, -9.5, 43.0, 9.5, 4.0, arc_segs=4, ccw=False),
    ]

    # End hub holes at X = -65.0 and X = +65.0: Ø6.2 mm bore + 4x M2.5 (Ø2.7) on Ø16 mm circle
    hub_small_holes: List[List[Vec2]] = []
    horn_recesses_ccw: List[List[Vec2]] = []
    horn_recesses_cw: List[List[Vec2]] = []
    hub_sets: List[List[List[Vec2]]] = []
    for cx in (-65.0, 65.0):
        bore = circle_pts(cx, 0.0, 3.1, n=24, ccw=False)
        m25 = [
            circle_pts(cx + 8.0 * math.cos(a), 8.0 * math.sin(a), 1.35, n=16, ccw=False)
            for a in [math.radians(45 + 90 * k) for k in range(4)]
        ]
        recess_ccw = circle_pts(cx, 0.0, 10.6, n=28, ccw=True)
        hub_small_holes.extend([bore] + m25)
        horn_recesses_ccw.append(recess_ccw)
        horn_recesses_cw.append(ensure_cw(recess_ccw))
        hub_sets.append([bore] + m25)

    # Bottom Z = 0
    m.add_cap_z(outer, truss_holes + hub_small_holes, 0.0, normal_up=False)
    # Top Z = 16 (with Ø21.2 mm recessed 25T horn seats)
    m.add_cap_z(outer, truss_holes + horn_recesses_cw, 16.0, normal_up=True)
    # Horn recess floor Z = 11
    for rec_ccw, h_list in zip(horn_recesses_ccw, hub_sets):
        m.add_cap_z(rec_ccw, h_list, 11.0, normal_up=True)

    # Vertical walls
    m.add_wall_z_loop(outer, 0.0, 16.0)
    for th in truss_holes:
        m.add_wall_z_loop(th, 0.0, 16.0)
    for sh in hub_small_holes:
        m.add_wall_z_loop(sh, 0.0, 11.0)
    for rec_cw in horn_recesses_cw:
        m.add_wall_z_loop(rec_cw, 11.0, 16.0)
    return m


def build_ar6s_04_forearm_120mm() -> MeshBuilder:
    """Exact 120.0 mm C-to-C link (150 x 30 x 14 mm) with elbow hub & wrist servo pocket."""
    m = MeshBuilder()

    # Elbow axis at X = -60.0 (left end at X = -73.5, R = 13.5 flaring to ±15.0 mm width)
    # Wrist servo shaft at X = +60.0 -> pocket X = +29.5..+70.0 (40.5 x 20.5 mm), right end at X = +76.5 -> total 150.0 mm!
    outer: List[Vec2] = [
        q2((76.5, -13.5)),
        q2((76.5, 13.5)),
        q2((73.0, 15.0)),
        q2((-44.0, 15.0)),
    ]
    for i in range(17):
        a = 0.5 * math.pi + math.pi * (i / 16.0)
        outer.append(q2((-60.0 + 13.5 * math.cos(a), 13.5 * math.sin(a))))
    outer.extend([q2((-44.0, -15.0)), q2((73.0, -15.0))])
    outer = ensure_ccw(clean_loop(outer))

    # 2 lightening cutouts between X = -40 and X = +18
    truss_holes = [
        rounded_rect_pts(-39.0, -8.5, -15.0, 8.5, 3.5, arc_segs=4, ccw=False),
        rounded_rect_pts(-9.0, -8.5, 15.0, 8.5, 3.5, arc_segs=4, ccw=False),
    ]

    # Elbow hub (X = -60.0): Ø6.2 bore + 4x M2.5 on Ø16 + Ø21.2 horn recess (Z = 9..14)
    elbow_bore = circle_pts(-60.0, 0.0, 3.1, n=24, ccw=False)
    elbow_m25 = [
        circle_pts(-60.0 + 8.0 * math.cos(a), 8.0 * math.sin(a), 1.35, n=16, ccw=False)
        for a in [math.radians(45 + 90 * k) for k in range(4)]
    ]
    elbow_small = [elbow_bore] + elbow_m25
    elbow_recess_ccw = circle_pts(-60.0, 0.0, 10.6, n=28, ccw=True)
    elbow_recess_cw = ensure_cw(elbow_recess_ccw)

    # Wrist MG996R servo pocket (40.5 x 20.5 mm): X = +29.5..+70.0 (shaft at +60.0), Y = -10.25..+10.25
    wrist_pocket = rect_pts(29.5, -10.25, 70.0, 10.25, ccw=False)
    # 4x M3 flange holes at X = +25.75 & +73.75 (48.0 mm spacing), Y = ±5.0 mm
    wrist_m3 = [
        circle_pts(xc, yc, 1.6, n=16, ccw=False)
        for xc in (25.75, 73.75)
        for yc in (-5.0, 5.0)
    ]
    through_holes = truss_holes + [wrist_pocket] + wrist_m3

    # Bottom Z = 0
    m.add_cap_z(outer, through_holes + elbow_small, 0.0, normal_up=False)
    # Top Z = 14
    m.add_cap_z(outer, through_holes + [elbow_recess_cw], 14.0, normal_up=True)
    # Elbow recess floor Z = 9
    m.add_cap_z(elbow_recess_ccw, elbow_small, 9.0, normal_up=True)

    m.add_wall_z_loop(outer, 0.0, 14.0)
    for h in through_holes:
        m.add_wall_z_loop(h, 0.0, 14.0)
    for sh in elbow_small:
        m.add_wall_z_loop(sh, 0.0, 9.0)
    m.add_wall_z_loop(elbow_recess_cw, 9.0, 14.0)
    return m


def build_ar6s_05_wrist_clevis() -> MeshBuilder:
    """Compact U-clevis (48 x 32 x 24 mm) with 23.0x12.5 mm MG90D pocket & M3 pivot bores."""
    m = MeshBuilder()

    # End block: X = +10..+24, Y = -16..+16, Z = 0..24
    # Include (±12, 0) and (±12, 24) so X=10 edges match the inner cheek faces (Y = ±12) 1-to-1!
    end_outer_uv = ensure_ccw([
        (-16.0, 0.0), (-12.0, 0.0), (12.0, 0.0), (16.0, 0.0),
        (16.0, 24.0), (12.0, 24.0), (-12.0, 24.0), (-16.0, 24.0),
    ])
    mg90_pocket_uv = rect_pts(-11.5, 5.75, 11.5, 18.25, ccw=False)
    m22_uv = [
        circle_pts(-13.8, 12.0, 1.1, n=16, ccw=False),
        circle_pts(13.8, 12.0, 1.1, n=16, ccw=False),
    ]

    # X = +10..+14 wall + pocket wall (no caps at X=10 or X=14; X=10 center web added explicitly below)
    m.add_extruded_axis(
        end_outer_uv,
        [mg90_pocket_uv],
        axis="x",
        s0=10.0,
        s1=14.0,
        cap0=False,
        cap1=False,
    )
    # Center web cap at X = +10 (-X facing) between Y = -12 and Y = +12 (around the MG90D pocket)
    center_web_uv = rect_pts(-12.0, 0.0, 12.0, 24.0, ccw=True)
    pts_w, tris_w = triangulate_polygon(center_web_uv, [mg90_pocket_uv])
    for a, b, c in tris_w:
        m.add_tri(
            (10.0, pts_w[a][0], pts_w[a][1]),
            (10.0, pts_w[c][0], pts_w[c][1]),
            (10.0, pts_w[b][0], pts_w[b][1]),
        )

    # At X = 14, close the two M2.2 blind-hole bottom disks facing +X!
    for yc in (-13.8, 13.8):
        disk_ccw = circle_pts(yc, 12.0, 1.1, n=16, ccw=True)
        pts2, tris2 = triangulate_polygon(disk_ccw, [])
        for a, b, c in tris2:
            m.add_tri(
                (14.0, pts2[a][0], pts2[a][1]),
                (14.0, pts2[b][0], pts2[b][1]),
                (14.0, pts2[c][0], pts2[c][1]),
            )

    # X = +14..+24: cap0=False (joins X=10..14 seamlessly), cap1=True (outer face at X=24)
    m.add_extruded_axis(
        end_outer_uv,
        [mg90_pocket_uv] + m22_uv,
        axis="x",
        s0=14.0,
        s1=24.0,
        cap0=False,
        cap1=True,
    )

    # Wait: look at the X=10..14 outer wall vs X=14..24 outer wall:
    # Both share the exact same outer_uv and mg90_pocket_uv! So skipping cap1 on X=10..14 and cap0 on X=14..24 leaves ZERO internal faces,
    # and the two M2.2 blind walls from X=14..24 close at X=14 onto the +X-facing disk caps!
    # Double check: at X=14, M2.2 wall edges at s0=14 go CW (facing inward, i.e., disk boundary edges reversed).

    # Two clevis cheeks: X = -24..+10, Z = 0..24 (u=Z, v=X for axis='y'!)
    # Wait: for axis='y', (u, v, s) -> (x=v, y=s, z=u)!
    cheek_uv = [q2((0.0, 10.0)), q2((24.0, 10.0)), q2((24.0, -12.0))]
    for i in range(1, 16):
        a = 0.5 * math.pi + math.pi * (i / 16.0)
        cheek_uv.append(q2((12.0 + 12.0 * math.sin(a), -12.0 + 12.0 * math.cos(a))))
    # Wait: let's compute clean circle arc at X = -12, Z = 12, R = 12 from top (Z=24, X=-12) through X=-24 to bottom (Z=0, X=-12):
    cheek_uv = [q2((0.0, 10.0)), q2((24.0, 10.0))]
    for i in range(17):
        ang = 0.5 * math.pi + math.pi * (i / 16.0)  # +90 deg (Z=24) -> +270 deg (Z=0) in (X,Z)
        z_pt = 12.0 + 12.0 * math.sin(ang)
        x_pt = -12.0 + 12.0 * math.cos(ang)
        cheek_uv.append(q2((z_pt, x_pt)))
    cheek_uv = ensure_ccw(clean_loop(cheek_uv))

    # Skip edge along X = +10: (u=24, v=10) -> (u=0, v=10) in CCW loop!
    # Verify edge direction in cheek_uv: (0, 10) -> (24, 10) is CCW?
    # Let's find exact edge in cheek_uv where both endpoints have v == 10.0:
    skip_x10 = []
    for i in range(len(cheek_uv)):
        pa = cheek_uv[i]
        pb = cheek_uv[(i + 1) % len(cheek_uv)]
        if abs(pa[1] - 10.0) < 1e-6 and abs(pb[1] - 10.0) < 1e-6:
            skip_x10.append((pa, pb))

    pivot_uv = circle_pts(12.0, -12.0, 1.6, n=20, ccw=False)
    horn_m25_uv = [
        circle_pts(12.0, -20.0, 1.35, n=16, ccw=False),
        circle_pts(12.0, -4.0, 1.35, n=16, ccw=False),
    ]

    # Left cheek (Y = -16..-12): pivot + 2x M2.5 horn mount holes
    m.add_extruded_axis(
        cheek_uv,
        [pivot_uv] + horn_m25_uv,
        axis="y",
        s0=-16.0,
        s1=-12.0,
        skip_wall_edges=skip_x10,
    )
    # Right cheek (Y = +12..+16): pivot bore
    m.add_extruded_axis(
        cheek_uv,
        [pivot_uv],
        axis="y",
        s0=12.0,
        s1=16.0,
        skip_wall_edges=skip_x10,
    )
    return m


def build_ar6s_06_gripper_body() -> MeshBuilder:
    """Parallel-jaw gripper housing (64 x 42 x 16 mm) with MG90D bay & parallel pivot holes."""
    m = MeshBuilder()
    # Outer chamfered/rounded rectangle: X = -32..+32 (64 mm), Y = -21..+21 (42 mm), Z = 0..16 mm
    outer = rounded_rect_pts(-32.0, -21.0, 32.0, 21.0, 5.0, arc_segs=6, ccw=True)

    # Central 23.0 x 12.5 mm MG90D servo bay + 2x M2.2 mounting holes (X = ±14.25, Y = 0)
    mg90_bay = rect_pts(-11.5, -6.25, 11.5, 6.25, ccw=False)
    servo_m22 = [
        circle_pts(-14.25, 0.0, 1.1, n=16, ccw=False),
        circle_pts(14.25, 0.0, 1.1, n=16, ccw=False),
    ]
    # Dual parallel linkage pivot holes (Ø3.2 mm, exact 9.0 mm bar spacing on each side)
    linkage_pivots = [
        circle_pts(xc, 13.0, 1.6, n=20, ccw=False)
        for xc in (-25.0, -16.0, 16.0, 25.0)
    ]
    # 4x M2.5 wrist flange mounting holes (Ø2.8 mm) along back (-Y) flange
    wrist_holes = [
        circle_pts(xc, -14.0, 1.4, n=16, ccw=False)
        for xc in (-18.0, -8.0, 8.0, 18.0)
    ]

    m.add_extruded_z(
        outer,
        [mg90_bay] + servo_m22 + linkage_pivots + wrist_holes,
        0.0,
        16.0,
    )
    return m


def build_ar6s_07_gripper_jaw_pair() -> MeshBuilder:
    """Left + right stepped serrated jaws (68 x 18 x 10 mm each), separated by 12 mm."""
    m = MeshBuilder()

    # Build one jaw in local coordinates (X = -34..+34, Y = 0..18), gripping teeth on Y = 0 edge (+X front)
    # Tail X = -34..-4 (Y = 0..18), front finger X = -4..+34 with stepped serrated inward profile
    pts: List[Vec2] = [
        (-30.0, 18.0),
        (30.0, 18.0),
        (34.0, 14.0),
        (34.0, 2.0),
    ]
    # 5 crisp sawtooth serrations along inward edge from X = +32 down to X = +2 (Y = 0..2.5)
    for k in range(5):
        xr = 32.0 - k * 6.0
        pts.append((xr, 0.0))
        pts.append((xr - 3.0, 2.4))
    pts.extend([
        (2.0, 0.0),
        (-4.0, 0.0),
        (-4.0, 4.0),
        (-30.0, 4.0),
        (-34.0, 8.0),
        (-34.0, 14.0),
    ])
    jaw_top_outer = ensure_ccw(clean_loop(pts))
    # Two Ø3.2 mm pivot & parallel-bar linkage holes (9.0 mm center-to-center matching gripper body!)
    jaw_top_holes = [
        circle_pts(-26.0, 11.0, 1.6, n=20, ccw=False),
        circle_pts(-17.0, 11.0, 1.6, n=20, ccw=False),
    ]

    # Top jaw shifted to Y = +6..+24 (18 mm wide)
    jaw1_outer = ensure_ccw([(p[0], p[1] + 6.0) for p in jaw_top_outer])
    jaw1_holes = [ensure_cw([(p[0], p[1] + 6.0) for p in h]) for h in jaw_top_holes]
    m.add_extruded_z(jaw1_outer, jaw1_holes, 0.0, 10.0)

    # Bottom jaw mirrored across Y=0 -> Y = -24..-6 (exact 12.0 mm gap between Y=-6 and Y=+6!)
    jaw2_outer = ensure_ccw([(p[0], -(p[1] + 6.0)) for p in jaw_top_outer])
    jaw2_holes = [ensure_cw([(p[0], -(p[1] + 6.0)) for p in h]) for h in jaw_top_holes]
    m.add_extruded_z(jaw2_outer, jaw2_holes, 0.0, 10.0)
    return m


def build_ar6s_08_electronics_tray() -> MeshBuilder:
    """Bench tray (136 x 96 x 18 mm) with UNO R4, PCA9685, and Ø12.2 mm E-stop panel hole."""
    m = MeshBuilder()

    # Outer 136 x 96 mm (X = -68..+68, Y = -48..+48), floor Z = 0..3, walls Z = 3..18
    # Front wall window X = +20..+52 (Y = -48..-44, Z = 3..18) has Y-extruded Ø12.2 mm E-stop hole!
    outer_pts = [
        (-68.0, -48.0),
        (20.0, -48.0),
        (52.0, -48.0),
        (68.0, -48.0),
        (68.0, 48.0),
        (-68.0, 48.0),
    ]
    outer_ccw = ensure_ccw(outer_pts)
    inner_pts = [
        (-64.0, -44.0),
        (20.0, -44.0),
        (52.0, -44.0),
        (64.0, -44.0),
        (64.0, 44.0),
        (-64.0, 44.0),
    ]
    inner_ccw = ensure_ccw(inner_pts)

    # UNO R4 4-hole standard Arduino mounting footprint (Board corner at X=-61, Y=-27)
    uno_x0, uno_y0 = -61.0, -27.0
    uno_holes = [
        circle_pts(uno_x0 + dx, uno_y0 + dy, 1.6, n=18, ccw=False)
        for dx, dy in ((14.0, 2.54), (66.04, 7.62), (66.04, 35.56), (15.24, 50.8))
    ]
    # PCA9685 4-hole footprint (55.9 x 19.1 mm) centered at (X = +32.0, Y = +12.0)
    pca_holes = [
        circle_pts(32.0 + sx * 27.95, 12.0 + sy * 9.55, 1.6, n=18, ccw=False)
        for sx in (-1.0, 1.0)
        for sy in (-1.0, 1.0)
    ]
    floor_holes = uno_holes + pca_holes

    # Floor bottom Z = 0
    m.add_cap_z(outer_ccw, floor_holes, 0.0, normal_up=False)
    # Floor top Z = 3 (covers inner cavity only; perimeter wall rises continuously from Z=0..18)
    m.add_cap_z(inner_ccw, floor_holes, 3.0, normal_up=True)

    # Floor hole walls Z = 0..3
    for h in floor_holes:
        m.add_wall_z_loop(h, 0.0, 3.0)

    # Outer wall Z = 0..3 (full perimeter)
    m.add_wall_z_loop(outer_ccw, 0.0, 3.0)

    # C-shaped wall Z = 3..18 excluding the front E-stop panel X = +20..+52, Y = -48..-44
    c_wall_ccw = ensure_ccw([
        (52.0, -48.0),
        (68.0, -48.0),
        (68.0, 48.0),
        (-68.0, 48.0),
        (-68.0, -48.0),
        (20.0, -48.0),
        (20.0, -44.0),
        (-64.0, -44.0),
        (-64.0, 44.0),
        (64.0, 44.0),
        (64.0, -44.0),
        (52.0, -44.0),
    ])
    # Top cap at Z = 18 for C-wall
    m.add_cap_z(c_wall_ccw, [], 18.0, normal_up=True)
    # Side walls of C-wall Z = 3..18, SKIPPING the two internal stitch faces X=+20 and X=+52!
    skip_c = [
        (q2((20.0, -48.0)), q2((20.0, -44.0))),
        (q2((52.0, -44.0)), q2((52.0, -48.0))),
    ]
    n_c = len(c_wall_ccw)
    for i in range(n_c):
        p0 = q2(c_wall_ccw[i])
        p1 = q2(c_wall_ccw[(i + 1) % n_c])
        if (p0, p1) in skip_c:
            continue
        m.add_quad((p0[0], p0[1], 3.0), (p1[0], p1[1], 3.0), (p1[0], p1[1], 18.0), (p0[0], p0[1], 18.0))

    # Front E-stop switch panel (X = +20..+52, Y = -48..-44, Z = 3..18) extruded along Y!
    # For axis='y', (u=Z, v=X, s=Y) -> (x=v, y=s, z=u)
    panel_uv = rect_pts(3.0, 20.0, 18.0, 52.0, ccw=True)
    estop_uv = circle_pts(10.5, 36.0, 6.1, n=32, ccw=False)
    # Skip Z=3 bottom edge, X=20 left edge, and X=52 right edge (all stitch cleanly into Z=3 floor & C-wall!)
    # In CCW rect_pts(3, 20, 18, 52): (3,20)->(18,20)->(18,52)->(3,52)->(3,20)
    skip_panel = [
        (q2((3.0, 20.0)), q2((18.0, 20.0))),
        (q2((18.0, 52.0)), q2((3.0, 52.0))),
        (q2((3.0, 52.0)), q2((3.0, 20.0))),
    ]
    m.add_extruded_axis(
        panel_uv,
        [estop_uv],
        axis="y",
        s0=-48.0,
        s1=-44.0,
        skip_wall_edges=skip_panel,
    )
    return m


# ---------------------------------------------------------------------------
# HEX-6P PART GENERATORS (6 parts)
# ---------------------------------------------------------------------------

def stewart_base_angles_deg() -> List[float]:
    """Exact Stewart base angles matching index.html: a_i = 60*i - 18*sign."""
    out: List[float] = []
    for i in range(6):
        sign = 1.0 if (i % 2) else -1.0
        out.append(60.0 * i - 18.0 * sign)
    return out


def stewart_top_angles_deg() -> List[float]:
    """Exact Stewart top angles matching index.html: b_i = 60*i + 18*sign."""
    out: List[float] = []
    for i in range(6):
        sign = 1.0 if (i % 2) else -1.0
        out.append(60.0 * i + 18.0 * sign)
    return out


def build_hex6p_01_base_hex_plate() -> MeshBuilder:
    """Hex base plate (R_circum=138 mm, flat-to-flat 239 mm, 8 mm thick), servo clusters, Ø74 cutout."""
    m = MeshBuilder()
    outer = hex_pts(138.0, rot_deg=30.0, ccw=True)

    # Central Ø74.0 mm wire/electronics access cutout
    center_cutout = circle_pts(0.0, 0.0, 37.0, n=36, ccw=False)

    # 6x M4 corner foot mounting holes (Ø4.4 mm) at the 6 vertices at R = 122.0 mm
    foot_holes = [
        circle_pts(
            122.0 * math.cos(math.radians(30.0 + 60.0 * i)),
            122.0 * math.sin(math.radians(30.0 + 60.0 * i)),
            2.2,
            n=20,
            ccw=False,
        )
        for i in range(6)
    ]

    # 6x paired servo bracket bolt clusters (matching 03_servo_mount_bracket feet so horn sits at R=125 mm)
    # Servo face sits at R = 113 mm (horn plane +12 mm -> R = 125.0 mm).
    # Bracket base feet are at Y_local = -6 mm -> R_feet = 93.0 mm, X_local = ±15.0 mm.
    # Tangential shaft offset of 10.25 mm shifts body center away from pair midpoint (30, 150, 270 deg).
    servo_holes: List[List[Vec2]] = []
    for i, a_deg in enumerate(stewart_base_angles_deg()):
        sign = 1.0 if (i % 2) else -1.0
        a = math.radians(a_deg)
        rad_x, rad_y = math.cos(a), math.sin(a)
        tan_x, tan_y = -math.sin(a), math.cos(a)
        # Shift bracket center away from midpoint: for even i (sign=-1, 18°), shift -10.25 tangentially (toward 0°)
        # for odd i (sign=+1, 42°), shift +10.25 tangentially (toward 60°).
        t_shift = sign * 10.25
        r_foot = 93.0
        for x_local in (-15.0, 15.0):
            t = t_shift + x_local
            hx = r_foot * rad_x + t * tan_x
            hy = r_foot * rad_y + t * tan_y
            servo_holes.append(circle_pts(hx, hy, 1.7, n=18, ccw=False))

    # UNO R4 under-mount footprint in the +Y (90 deg) open bay (X in [-26..+26], Y in [+44..+96])
    # Rotated 90 deg CCW so board long axis runs along +Y (Y0 = +40, X0 = +26.7)
    uno_holes: List[List[Vec2]] = []
    for dx, dy in ((14.0, 2.54), (66.04, 7.62), (66.04, 35.56), (15.24, 50.8)):
        # Rotate (dx, dy) around (34.3, 26.65) by 90 deg and place centered at (0, 69)
        ux = -(dy - 26.65)
        uy = (dx - 34.3) + 69.0
        uno_holes.append(circle_pts(ux, uy, 1.6, n=16, ccw=False))

    # PCA9685 under-mount footprint (55.9 x 19.1 mm) in the -Y open sector (centered at X=0, Y=-58)
    pca_holes = [
        circle_pts(sx * 27.95, -58.0 + sy * 9.55, 1.6, n=16, ccw=False)
        for sx in (-1.0, 1.0)
        for sy in (-1.0, 1.0)
    ]

    m.add_extruded_z(
        outer,
        [center_cutout] + foot_holes + servo_holes + uno_holes + pca_holes,
        0.0,
        8.0,
    )
    return m


def build_hex6p_02_top_motion_plate() -> MeshBuilder:
    """Hex top platform (R_circum=100 mm, 6 mm base + 4 mm ball-retaining lip rim)."""
    m = MeshBuilder()

    # Build outer boundary as R_circum = 100 mm regular hexagon (vertices at 30, 90, 150, 210, 270, 330)
    # with smooth outward Ø12 mm clevis lugs centered at exact R = 90.0 mm, b_i = 60*i + 18*sign
    # so every M3 hole has >= 4.35 mm wall margin while max radius stays <= 100.0 mm!
    top_angles = stewart_top_angles_deg()
    # Build outer polygon by tracing each of the 6 vertices and 6 anchor clevis lugs around 0..360 deg
    # Wait: let's place lug arcs cleanly between the straight hex edges by sampling outer boundary
    # as max(r_hex(theta), r_lugs(theta))? Even cleaner: exact polygon merging hex corners & lug arcs!
    # At b_i = -18, 78, 102, 198, 222, 318: notice they sit near vertices 330, 90, 210 (±12 deg)!
    # Let's construct each 120-deg sector symmetrically around vertex V in {90, 210, 330}:
    # From flat midpoint (V - 60): corner (V - 60?) Wait: vertices are at 30, 90, 150, 210, 270, 330!
    # Around V = 90: adjacent vertices are 30 and 150. Anchor angles are V - 12 = 78 and V + 12 = 102.
    # For lug at (90, 78°), R_lug=6.0: compute exact tangent intersections or clean 8-pt arc protruding slightly past edge!
    outer_pts: List[Vec2] = []
    # Trace vertices 30, 90, 150, 210, 270, 330.
    # Edges where anchor holes sit: (30->90 at 78°), (90->150 at 102°), (150->210 at 198°), (210->270 at 222°), (270->330 at 318°), (330->30 at 342°).
    # In edge (V1 -> V2), find where circle(center=90*e_b, R=6.2) crosses edge segment V1..V2!
    def hex_v(deg: float, r: float = 100.0) -> Vec2:
        a = math.radians(deg)
        return (r * math.cos(a), r * math.sin(a))

    def seg_circle_intersections(p1: Vec2, p2: Vec2, c: Vec2, r: float) -> List[Tuple[float, Vec2]]:
        dx, dy = p2[0] - p1[0], p2[1] - p1[1]
        fx, fy = p1[0] - c[0], p1[1] - c[1]
        a = dx * dx + dy * dy
        b = 2.0 * (fx * dx + fy * dy)
        cc = fx * fx + fy * fy - r * r
        disc = b * b - 4.0 * a * cc
        if disc <= 1e-9:
            return []
        sd = math.sqrt(disc)
        res = []
        for t in ((-b - sd) / (2.0 * a), (-b + sd) / (2.0 * a)):
            if 0.0 < t < 1.0:
                res.append((t, (p1[0] + t * dx, p1[1] + t * dy)))
        res.sort()
        return res

    edge_pairs = [
        (30.0, 90.0, 78.0),
        (90.0, 150.0, 102.0),
        (150.0, 210.0, 198.0),
        (210.0, 270.0, 222.0),
        (270.0, 330.0, 318.0),
        (330.0, 390.0, 342.0),
    ]
    for v1_deg, v2_deg, lug_deg in edge_pairs:
        p1 = hex_v(v1_deg)
        p2 = hex_v(v2_deg)
        outer_pts.append(q2(p1))
        lc = hex_v(lug_deg, 90.0)
        hits = seg_circle_intersections(p1, p2, lc, 6.2)
        if len(hits) == 2:
            (_, q_in), (_, q_out) = hits
            ang0 = math.atan2(q_in[1] - lc[1], q_in[0] - lc[0])
            ang1 = math.atan2(q_out[1] - lc[1], q_out[0] - lc[0])
            # Take shorter outward CCW sweep from ang0 to ang1
            da = (ang1 - ang0) % (2.0 * math.pi)
            if da > math.pi:
                da -= 2.0 * math.pi
            for k in range(7):
                ak = ang0 + da * (k / 6.0)
                outer_pts.append(q2((lc[0] + 6.2 * math.cos(ak), lc[1] + 6.2 * math.sin(ak))))
    outer = ensure_ccw(clean_loop(outer_pts))

    # 6x M3 ball-joint anchor clevis holes (Ø3.3 mm) at exact R = 90.0 mm, b_i
    clevis_holes = [
        circle_pts(
            90.0 * math.cos(math.radians(b)),
            90.0 * math.sin(math.radians(b)),
            1.65,
            n=20,
            ccw=False,
        )
        for b in top_angles
    ]

    # Center 4x M3 (20 mm square) BNO085 IMU / camera mount holes
    imu_holes = [
        circle_pts(sx * 10.0, sy * 10.0, 1.65, n=18, ccw=False)
        for sx in (-1.0, 1.0)
        for sy in (-1.0, 1.0)
    ]

    # 3 symmetric rounded-trapezoid weight-relief cutouts at 30, 150, 270 deg (R = 30..64 mm)
    relief_holes: List[List[Vec2]] = []
    for base_deg in (30.0, 150.0, 270.0):
        # Rounded arc-slot spanning +-22 deg around base_deg, from R=34 to R=58
        pts_w: List[Vec2] = []
        a_start = math.radians(base_deg - 22.0)
        a_end = math.radians(base_deg + 22.0)
        for k in range(9):
            a = a_start + (a_end - a_start) * (k / 8.0)
            pts_w.append(q2((58.0 * math.cos(a), 58.0 * math.sin(a))))
        for k in range(9):
            a = a_end - (a_end - a_start) * (k / 8.0)
            pts_w.append(q2((34.0 * math.cos(a), 34.0 * math.sin(a))))
        relief_holes.append(ensure_cw(clean_loop(pts_w)))

    all_base_holes = clevis_holes + imu_holes + relief_holes

    # Raised 4 mm ball-retaining hexagonal lip rim (Z = 6..10 mm): R_outer = 85 mm, R_inner = 79 mm
    # Notice r_hex85 at 78° is 77.4 mm < 83.8 mm (clear inside all 6 clevis screw heads at R = 90!)
    rim_outer_ccw = hex_pts(85.0, rot_deg=30.0, ccw=True)
    rim_inner_cw = hex_pts(79.0, rot_deg=30.0, ccw=False)
    rim_outer_cw = ensure_cw(rim_outer_ccw)

    # Bottom cap Z = 0
    m.add_cap_z(outer, all_base_holes, 0.0, normal_up=False)
    # Top cap Z = 6 outside rim (outer \ (rim_outer + clevis_holes))
    m.add_cap_z(outer, [rim_outer_cw] + clevis_holes, 6.0, normal_up=True)
    # Top cap Z = 6 inside rim (rim_inner \ (imu_holes + relief_holes))
    m.add_cap_z(ensure_ccw(rim_inner_cw), imu_holes + relief_holes, 6.0, normal_up=True)
    # Rim top cap Z = 10
    m.add_cap_z(rim_outer_ccw, [rim_inner_cw], 10.0, normal_up=True)

    # Walls
    m.add_wall_z_loop(outer, 0.0, 6.0)
    for h in all_base_holes:
        m.add_wall_z_loop(h, 0.0, 6.0)
    m.add_wall_z_loop(rim_outer_ccw, 6.0, 10.0)
    m.add_wall_z_loop(rim_inner_cw, 6.0, 10.0)
    return m


def build_hex6p_03_servo_mount_bracket() -> MeshBuilder:
    """Standard rotary servo bracket (54 x 28 x 46 mm) with 40.5x20.5 bay, 4x M3 & 2x M3 feet."""
    m = MeshBuilder()

    # Base foot plate: X = -27..+27 (54 mm), Y = -14..+14 (28 mm), Z = 0..6 mm
    base_outer = rect_pts(-27.0, -14.0, 27.0, 14.0, ccw=True)
    # 2x M3 base mounting feet at X = ±15.0, Y = -6.0
    foot_m3 = [
        circle_pts(-15.0, -6.0, 1.7, n=20, ccw=False),
        circle_pts(15.0, -6.0, 1.7, n=20, ccw=False),
    ]
    # Upright servo face wall footprint on Z=6: X = -27..+27, Y = +4..+14 (10 mm thick)
    # plus two 4 mm stiffening gusset footprints at X = -27..-23 and +23..+27, Y = -14..+4
    # Combined upright + gusset footprint is a clean U-shape on Z=6!
    # Wait: even cleaner, split Z=6 top into:
    # - Open region under upright+gussets (U-profile polygon)
    # - Interior deck between gussets (X = -23..+23, Y = -14..+4) with the 2x M3 feet!
    u_foot_cw = ensure_cw([
        (-27.0, -14.0),
        (-23.0, -14.0),
        (-23.0, 4.0),
        (23.0, 4.0),
        (23.0, -14.0),
        (27.0, -14.0),
        (27.0, 14.0),
        (-27.0, 14.0),
    ])

    # Bottom face Z = 0
    m.add_cap_z(base_outer, foot_m3, 0.0, normal_up=False)
    # Top face Z = 6 (covers inner deck [-23..23] x [-14..4] only, avoiding internal faces under wall/gussets!)
    inner_deck = rect_pts(-23.0, -14.0, 23.0, 4.0, ccw=True)
    # Wait: at Z=6, outer boundary of base_outer is split between u_foot_cw (which rises above Z=6) and inner_deck (which stops at Z=6)!
    # Make sure base_outer wall from Z=0..6 matches!
    # Actually: if base_outer has vertices matching inner_deck at (-23,-14), (23,-14), then:
    #   On base_outer (Z=0..6): (-27,-14)->(-23,-14)->(23,-14)->(27,-14)->(27,14)->(-27,14)
    #   At Z=6: inner_deck has (-23,-14)->(23,-14)->(23,4)->(-23,4).
    #   So at Z=6, the U-shaped wall/gussets rise cleanly from Z=6 while sharing the exact edges:
    #     (-23,-14)->(23,-14)? No, that edge is on Z=6 cap of inner_deck AND Z=0..6 base outer wall!
    #     And (23,-14)->(23,4)->(-23,4)->(-23,-14) are shared between inner_deck Z=6 cap and the inner walls of gussets+upright!
    base_outer_exact = ensure_ccw([
        (-27.0, -14.0), (-23.0, -14.0), (23.0, -14.0), (27.0, -14.0),
        (27.0, 14.0), (-27.0, 14.0),
    ])
    # Check: Z=0 cap uses base_outer_exact, Z=0..6 walls use base_outer_exact & foot_m3
    # Z=6 cap uses inner_deck (with foot_m3 holes)!
    # Let's make sure the gussets (X=-27..-23 and +23..+27) go from Z=6 to Z=22,
    # and upright wall (X=-27..+27, Y=+4..+14) goes from Z=6 to Z=46!
    # Wait: if gussets and upright wall are separate segments, they share Y=+4 at X=-27..-23 and +23..+27!
    # Instead, avoid ANY internal face between gussets and upright wall by building:
    # 1. Gussets from Y=-14 to Y=+4 ONLY (Z=6..22), with Y=+4 face OMITTED, and
    # 2. Upright wall from Y=+4 to Y=+14 (Z=6..46), extruded along Y!
    # On the upright wall's Y=+4 face, we simply include the two gusset rectangles as CW holes ([-27..-23]x[6..22] and [23..27]x[6..22])!
    # WAIT: check X=-27..-23 at Z=6!
    # On upright wall: bottom edge at Z=6 goes X=-27..+27, EXCEPT inside [-27..-23] and [23..27] at Y=+4?
    # Even simpler!! What if the two gussets sit from Y = -14 to Y = +4 as triangular/stepped ribs extruded along X,
    # AND at Y=+4 their Z=6..22 end is a hole in the Y=+4 face of the upright wall, while at Z=6 their bottom face is OMITTED!
    # Let's trace every single edge at Z=6 to verify 100% cancellation:
    # - Base outer wall (0..6): (-27,-14)->(-23,-14)->(23,-14)->(27,-14)->(27,14)->(-27,14)
    # - Inner deck Z=6 cap (+Z): (-23,-14)->(23,-14)->(23,4)->(-23,4)
    # - Left gusset (X=-27..-23, Y=-14..+4, Z=6..22, slope from (-14, 8) to (+4, 22)):
    #     Omit Z=6 bottom edge (-14,6)->(+4,6) AND omit Y=+4 vertical edge (+4,6)->(+4,22)!
    #     Wait: at Z=6, left gusset has edge X=-27 (Y:+4->-14), edge Y=-14 (X:-27->-23), edge X=-23 (Y:-14->+4).
    #     Notice edge X=-23 (Y:-14->+4) cancels inner_deck's (-23,4)->(-23,-14)!
    #     Edge Y=-14 (X:-27->-23) cancels base_outer's (-27,-14)->(-23,-14)!
    #     Edge X=-27 (Y:+4->-14) cancels base_outer's (-27,-14)->(-27,+4) if (-27,+4) is a vertex on base_outer!
    # YES! Include (-27, 4) and (27, 4) as vertices on base_outer_exact!
    base_outer_exact = ensure_ccw([
        (-27.0, -14.0), (-23.0, -14.0), (23.0, -14.0), (27.0, -14.0),
        (27.0, 4.0), (27.0, 14.0), (-27.0, 14.0), (-27.0, 4.0),
    ])
    m = MeshBuilder()
    m.add_cap_z(base_outer_exact, foot_m3, 0.0, normal_up=False)
    m.add_wall_z_loop(base_outer_exact, 0.0, 6.0)
    for fh in foot_m3:
        m.add_wall_z_loop(fh, 0.0, 6.0)
    m.add_cap_z(inner_deck, foot_m3, 6.0, normal_up=True)

    # Left & right gussets extruded along X (u=Y, v=Z -> (x=s, y=u, z=v))
    # Gusset profile (Y, Z): (-14, 6) -> (+4, 6) -> (+4, 18) -> (-14, 9), leaving clear room below Z=23.25 flange screws
    gusset_uv = ensure_ccw([(-14.0, 6.0), (4.0, 6.0), (4.0, 18.0), (-14.0, 9.0)])
    skip_gusset = [
        (q2((-14.0, 6.0)), q2((4.0, 6.0))),   # Z=6 bottom sits on base
        (q2((4.0, 6.0)), q2((4.0, 18.0))),    # Y=+4 back joins upright wall
    ]
    for s0, s1 in ((-27.0, -23.0), (23.0, 27.0)):
        m.add_extruded_axis(gusset_uv, [], axis="x", s0=s0, s1=s1, skip_wall_edges=skip_gusset)

    # Upright wall (Y = +4..+14, X = -27..+27, Z = 6..46) extruded along Y!
    # For axis='y', (u=Z, v=X, s=Y) -> (x=v, y=s, z=u)
    wall_uv = ensure_ccw([
        (6.0, -27.0), (18.0, -27.0), (46.0, -27.0),
        (46.0, 27.0), (18.0, 27.0), (6.0, 27.0),
    ])
    # 40.5 x 20.5 mm servo bay centered at X=0, Z=28.25 (Z = 18.0..38.5)
    bay_uv = rect_pts(18.0, -20.25, 38.5, 20.25, ccw=False)
    # 4x M3 servo flange mounting holes at X = ±24.0, Z = 23.25 & 33.25
    flange_m3_uv = [
        circle_pts(zc, xc, 1.65, n=16, ccw=False)
        for zc in (23.25, 33.25)
        for xc in (-24.0, 24.0)
    ]
    wall_s0_uv = ensure_ccw([
        (6.0, -23.0), (18.0, -23.0), (18.0, -27.0), (46.0, -27.0),
        (46.0, 27.0), (18.0, 27.0), (18.0, 23.0), (6.0, 23.0),
    ])
    pts_s0, tris_s0 = triangulate_polygon(wall_s0_uv, [bay_uv] + flange_m3_uv)
    for a, b, c in tris_s0:
        pa, pb, pc = pts_s0[a], pts_s0[b], pts_s0[c]
        m.add_tri((pa[1], 4.0, pa[0]), (pc[1], 4.0, pc[0]), (pb[1], 4.0, pb[0]))

    pts_s1, tris_s1 = triangulate_polygon(wall_uv, [bay_uv] + flange_m3_uv)
    for a, b, c in tris_s1:
        pa, pb, pc = pts_s1[a], pts_s1[b], pts_s1[c]
        m.add_tri((pa[1], 14.0, pa[0]), (pb[1], 14.0, pb[0]), (pc[1], 14.0, pc[0]))

    # Upright outer walls (Y = 4..14) following CCW wall_uv direction:
    # (u, v) CCW in wall_uv is: (6,-27)->(18,-27)->(46,-27)->(46,27)->(18,27)->(6,27) [skip bottom (6,27)->(6,-27)]
    upright_wall_edges = [
        ((6.0, -27.0), (18.0, -27.0)),
        ((18.0, -27.0), (46.0, -27.0)),
        ((46.0, -27.0), (46.0, 27.0)),
        ((46.0, 27.0), (18.0, 27.0)),
        ((18.0, 27.0), (6.0, 27.0)),
    ]
    for p0, p1 in upright_wall_edges:
        m.add_quad((p0[1], 4.0, p0[0]), (p1[1], 4.0, p1[0]), (p1[1], 14.0, p1[0]), (p0[1], 14.0, p0[0]))

    # Upright hole walls (bay_uv + flange_m3_uv) Y = 4..14
    for hloop in [bay_uv] + flange_m3_uv:
        hn = len(hloop)
        for i in range(hn):
            p0 = q2(hloop[i])
            p1 = q2(hloop[(i + 1) % hn])
            m.add_quad((p0[1], 4.0, p0[0]), (p1[1], 4.0, p1[0]), (p1[1], 14.0, p1[0]), (p0[1], 14.0, p0[0]))

    return m


def build_hex6p_04_servo_horn_25mm() -> MeshBuilder:
    """Reinforced 25.0 mm C-to-C horn (14 mm wide x 6 mm thick), Ø6 spline + 4x M2.5 + Ø3.2 pin."""
    m = MeshBuilder()
    # Shaft at X = 0 (R = 7.0 mm -> 14.0 mm wide), pin at X = +25.0 mm (R = 6.0 mm -> 12.0 mm tip)
    # Total length: -7.0..+31.0 = 38.0 mm, width = 14.0 mm, thickness = 6.0 mm
    outer: List[Vec2] = []
    # Right tip arc around (25, 0), R = 6.0, -85..+85 deg
    for i in range(15):
        a = math.radians(-85.0 + 170.0 * (i / 14.0))
        outer.append(q2((25.0 + 6.0 * math.cos(a), 6.0 * math.sin(a))))
    # Left hub arc around (0, 0), R = 7.0, +90..+270 deg (hits exact +-7.0 mm in Y)
    for i in range(17):
        a = math.radians(90.0 + 180.0 * (i / 16.0))
        outer.append(q2((7.0 * math.cos(a), 7.0 * math.sin(a))))
    outer = ensure_ccw(clean_loop(outer))

    spline_bore = circle_pts(0.0, 0.0, 3.0, n=28, ccw=False)
    # 4x M2.5 tap holes (Ø2.4 mm) on Ø10.1 mm circle (R = 5.05 mm), cleanly inside 14 mm hub width
    m25_holes = [
        circle_pts(5.05 * math.cos(a), 5.05 * math.sin(a), 1.2, n=16, ccw=False)
        for a in [math.radians(45 + 90 * k) for k in range(4)]
    ]
    ball_pin = circle_pts(25.0, 0.0, 1.6, n=24, ccw=False)

    m.add_extruded_z(outer, [spline_bore] + m25_holes + [ball_pin], 0.0, 6.0)
    return m


def build_hex6p_05_rod_end_clevis_spacer() -> MeshBuilder:
    """M3 ball-joint standoff spacer (Ø10.0 mm OD, Ø3.3 mm bore, 8.0 mm tall)."""
    m = MeshBuilder()
    outer = circle_pts(0.0, 0.0, 5.0, n=28, ccw=True)
    bore = circle_pts(0.0, 0.0, 1.65, n=24, ccw=False)
    m.add_extruded_z(outer, [bore], 0.0, 8.0)
    return m


def build_hex6p_06_base_leg_foot() -> MeshBuilder:
    """Hex base riser foot (32 mm tall, Ø24 mm base tapered to Ø16 mm top, Ø4.2 mm M4 bore)."""
    m = MeshBuilder()
    n = 32
    r_in = 2.1

    # Conformal multi-level revolution: Z=0..4 (R=12.0), Z=4..24 (taper R=12.0 -> R=8.0), Z=24..32 (R=8.0)
    levels = [
        (0.0, 12.0),
        (4.0, 12.0),
        (24.0, 8.0),
        (32.0, 8.0),
    ]

    bore_cw = circle_pts(0.0, 0.0, r_in, n=n, ccw=False)
    rings_ccw = [circle_pts(0.0, 0.0, r_out, n=n, ccw=True) for _, r_out in levels]

    # Bottom cap Z = 0, top cap Z = 32
    m.add_cap_z(rings_ccw[0], [bore_cw], 0.0, normal_up=False)
    m.add_cap_z(rings_ccw[-1], [bore_cw], 32.0, normal_up=True)

    # Bore wall Z = 0..32
    m.add_wall_z_loop(bore_cw, 0.0, 32.0)

    # Outer stepped/tapered side quads connecting exact matching ring vertices
    for k in range(len(levels) - 1):
        z_bot = q1(levels[k][0])
        z_top = q1(levels[k + 1][0])
        r_bot = rings_ccw[k]
        r_top = rings_ccw[k + 1]
        for i in range(n):
            j = (i + 1) % n
            m.add_quad(
                (r_bot[i][0], r_bot[i][1], z_bot),
                (r_bot[j][0], r_bot[j][1], z_bot),
                (r_top[j][0], r_top[j][1], z_top),
                (r_top[i][0], r_top[i][1], z_top),
            )
    return m


BUILDERS = {
    "ar6s": [
        ("01_base_pedestal.stl", build_ar6s_01_base_pedestal),
        ("02_turret_shoulder_yoke.stl", build_ar6s_02_turret_shoulder_yoke),
        ("03_upper_arm_130mm.stl", build_ar6s_03_upper_arm_130mm),
        ("04_forearm_120mm.stl", build_ar6s_04_forearm_120mm),
        ("05_wrist_clevis.stl", build_ar6s_05_wrist_clevis),
        ("06_gripper_body.stl", build_ar6s_06_gripper_body),
        ("07_gripper_jaw_pair.stl", build_ar6s_07_gripper_jaw_pair),
        ("08_electronics_tray.stl", build_ar6s_08_electronics_tray),
    ],
    "hex6p": [
        ("01_base_hex_plate.stl", build_hex6p_01_base_hex_plate),
        ("02_top_motion_plate.stl", build_hex6p_02_top_motion_plate),
        ("03_servo_mount_bracket.stl", build_hex6p_03_servo_mount_bracket),
        ("04_servo_horn_25mm.stl", build_hex6p_04_servo_horn_25mm),
        ("05_rod_end_clevis_spacer.stl", build_hex6p_05_rod_end_clevis_spacer),
        ("06_base_leg_foot.stl", build_hex6p_06_base_leg_foot),
    ],
}


def main() -> None:
    cad_root = Path(__file__).resolve().parent
    total_files = 0
    for build_name, parts in BUILDERS.items():
        out_dir = cad_root / build_name
        out_dir.mkdir(parents=True, exist_ok=True)
        for fname, builder_fn in parts:
            mesh = builder_fn()
            out_path = out_dir / fname
            tris = mesh.write_binary_stl(out_path, f"{build_name.upper()} {fname}")
            size_kb = out_path.stat().st_size / 1024.0
            print(f"[build] {build_name}/{fname:<30s} -> {tris:5d} tris ({size_kb:6.1f} KB)")
            total_files += 1
    print(f"Generated {total_files} binary STL files successfully.")


if __name__ == "__main__":
    main()
