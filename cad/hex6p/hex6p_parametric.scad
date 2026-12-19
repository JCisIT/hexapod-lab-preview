// ============================================================================
// HEX-6P Rotary Stewart Platform — Parametric OpenSCAD Master Assembly
// Hexapod.info / Taedyn Robotics Lab
// Units: millimeters (mm) | Print orientation: Z = 0 flat on build plate
// ============================================================================
// Geometry matches index.html Stewart IK exactly:
//   Base servo shaft radius  B_r = 125.0 mm, angles a_i = 60*i - 18*sign
//   Top ball-joint radius    P_r =  90.0 mm, angles b_i = 60*i + 18*sign
//   Servo horn length        a   =  25.0 mm
//   Nominal push-rod length  s   = 155.0 mm (neutral plate Z = 145 mm)
// ============================================================================

$fn = 36;

// --- Selectable render target ("all" or specific part ID) ---
part = "all"; // ["all","01","02","03","04","05","06"]

// --- Stewart platform kinematic parameters ---
base_r_circum   = 138.0;  // 239.02 mm flat-to-flat (fits 256x256 bed)
base_servo_r    = 125.0;  // Base servo horn plane radius
top_r_circum    = 100.0;  // Top platform circumradius
top_anchor_r    =  90.0;  // Top ball-joint clevis radius
horn_c2c        =  25.0;  // Rotary servo horn center-to-center length
servo_shaft_off =  10.25; // Shaft offset from body centerline on 40.5 mm servo

// --- Fasteners & servo envelope ---
m25_tap_d       = 2.4;
m3_clr_d        = 3.3;
m3_mount_d      = 3.4;
m4_clr_d        = 4.4;
std_servo_len   = 40.5;
std_servo_wid   = 20.5;

// ============================================================================
// Helper Functions
// ============================================================================
function stw_sign(i) = (i % 2 == 1) ? 1 : -1;
function stw_base_ang(i) = 60 * i - 18 * stw_sign(i);
function stw_top_ang(i)  = 60 * i + 18 * stw_sign(i);

// ============================================================================
// 01 · Hexagonal Base Plate (R_circum = 138 mm, 239 mm flat-to-flat, 8 mm)
// ============================================================================
module part_01_base_hex_plate() {
    plate_h = 8.0;
    difference() {
        rotate([0, 0, 30]) cylinder(r = base_r_circum, h = plate_h, $fn = 6);
        // Central Ø74 mm electronics/wire access cutout
        translate([0, 0, -0.5]) cylinder(d = 74.0, h = plate_h + 1);
        // 6x M4 corner foot mounting holes at R = 122 mm
        for (i = [0:5]) {
            a = 30 + 60 * i;
            translate([122*cos(a), 122*sin(a), -0.5]) cylinder(d = m4_clr_d, h = plate_h + 1);
        }
        // 6x paired servo bracket bolt clusters (horn plane sits at exact R = 125 mm)
        for (i = [0:5]) {
            a = stw_base_ang(i);
            sign = stw_sign(i);
            rotate([0, 0, a])
                translate([93.0, sign * servo_shaft_off, -0.5]) {
                    translate([0, -15.0, 0]) cylinder(d = m3_mount_d, h = plate_h + 1);
                    translate([0,  15.0, 0]) cylinder(d = m3_mount_d, h = plate_h + 1);
                }
        }
        // UNO R4 under-mount holes (+Y open bay)
        for (p = [[14.0, 2.54], [66.04, 7.62], [66.04, 35.56], [15.24, 50.8]]) {
            translate([-(p[1] - 26.65), (p[0] - 34.3) + 69.0, -0.5])
                cylinder(d = 3.2, h = plate_h + 1);
        }
        // PCA9685 under-mount holes (55.9 x 19.1 mm, -Y open bay)
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * 27.95, -58.0 + sy * 9.55, -0.5])
                cylinder(d = 3.2, h = plate_h + 1);
        }
    }
}

// ============================================================================
// 02 · Hexagonal Top Motion Plate (R_circum = 100 mm, 6 mm + 4 mm lip rim)
// ============================================================================
module part_02_top_motion_plate() {
    deck_h = 6.0;
    rim_h  = 4.0;
    difference() {
        union() {
            // 6 mm base plate with Ø12.4 mm integrated clevis bosses at R = 90 mm
            linear_extrude(height = deck_h) {
                union() {
                    rotate([0, 0, 30]) circle(r = top_r_circum, $fn = 6);
                    for (i = [0:5]) {
                        b = stw_top_ang(i);
                        translate([top_anchor_r * cos(b), top_anchor_r * sin(b)])
                            circle(r = 6.2);
                    }
                }
            }
            // Raised 4 mm ball-retaining hexagonal lip rim (R_outer = 85 mm, R_inner = 79 mm)
            translate([0, 0, deck_h])
                linear_extrude(height = rim_h) {
                    difference() {
                        rotate([0, 0, 30]) circle(r = 85.0, $fn = 6);
                        rotate([0, 0, 30]) circle(r = 79.0, $fn = 6);
                    }
                }
        }
        // 6x M3 ball-joint anchor clevis holes at R = 90 mm, b_i
        for (i = [0:5]) {
            b = stw_top_ang(i);
            translate([top_anchor_r * cos(b), top_anchor_r * sin(b), -0.5])
                cylinder(d = m3_clr_d, h = deck_h + 1);
        }
        // Center 4x M3 (20 mm square) BNO085 IMU / camera mount
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * 10.0, sy * 10.0, -0.5]) cylinder(d = m3_clr_d, h = deck_h + 1);
        }
        // 3 symmetric weight-relief sector cutouts
        for (deg = [30, 150, 270]) {
            rotate([0, 0, deg])
                translate([0, 0, -0.5])
                    linear_extrude(height = deck_h + 1)
                        difference() {
                            circle(r = 58.0);
                            circle(r = 34.0);
                            rotate([0, 0,  22]) translate([-70, 0]) square([140, 140]);
                            rotate([0, 0, -22]) translate([-70, -140]) square([140, 140]);
                        }
        }
    }
}

// ============================================================================
// 03 · Rotary Servo Mount Bracket (54 x 28 x 46 mm, qty 6)
// ============================================================================
module part_03_servo_mount_bracket() {
    difference() {
        union() {
            // Base foot flange
            translate([-27, -14, 0]) cube([54, 28, 6]);
            // Upright servo face wall
            translate([-27, 4, 6]) cube([54, 10, 40]);
            // Side stiffening gussets (below lower M3 flange screws)
            for (sx = [-27, 23]) {
                translate([sx, 0, 0])
                    rotate([90, 0, 90])
                        linear_extrude(height = 4)
                            polygon([[-14, 6], [4, 6], [4, 18], [-14, 9]]);
            }
        }
        // 2x M3 base mounting feet
        for (xc = [-15, 15]) {
            translate([xc, -6, -0.5]) cylinder(d = m3_mount_d, h = 7);
        }
        // 40.5 x 20.5 mm servo bay
        translate([-std_servo_len/2, 3.5, 18.0]) cube([std_servo_len, 11, std_servo_wid]);
        // 4x M3 servo flange mounting holes
        for (xc = [-24, 24], zc = [23.25, 33.25]) {
            translate([xc, 3.5, zc]) rotate([-90, 0, 0]) cylinder(d = m3_clr_d, h = 11);
        }
    }
}

// ============================================================================
// 04 · Reinforced 25 mm Servo Horn (38 x 14 x 6 mm, qty 6)
// ============================================================================
module part_04_servo_horn_25mm() {
    difference() {
        linear_extrude(height = 6.0) {
            hull() {
                circle(r = 7.0);
                translate([horn_c2c, 0]) circle(r = 6.0);
            }
        }
        // Ø6.0 mm spline collar bore
        translate([0, 0, -0.5]) cylinder(d = 6.0, h = 7);
        // 4x M2.5 tie-down holes
        for (k = [0:3]) {
            a = 45 + 90 * k;
            translate([5.05 * cos(a), 5.05 * sin(a), -0.5]) cylinder(d = m25_tap_d, h = 7);
        }
        // Ø3.2 mm M3 ball-link pin hole at exact 25.0 mm center distance
        translate([horn_c2c, 0, -0.5]) cylinder(d = 3.2, h = 7);
    }
}

// ============================================================================
// 05 · Rod-End Clevis Spacer (Ø10 x 8 mm, Ø3.3 mm bore, qty 12)
// ============================================================================
module part_05_rod_end_clevis_spacer() {
    difference() {
        cylinder(d = 10.0, h = 8.0);
        translate([0, 0, -0.5]) cylinder(d = m3_clr_d, h = 9.0);
    }
}

// ============================================================================
// 06 · Hex Base Riser Foot (Ø24 -> Ø16 x 32 mm, Ø4.2 mm bore, qty 6)
// ============================================================================
module part_06_base_leg_foot() {
    difference() {
        union() {
            cylinder(d = 24.0, h = 4.0);
            translate([0, 0, 4.0]) cylinder(d1 = 24.0, d2 = 16.0, h = 20.0);
            translate([0, 0, 24.0]) cylinder(d = 16.0, h = 8.0);
        }
        translate([0, 0, -0.5]) cylinder(d = 4.2, h = 33.0);
    }
}

// ============================================================================
// Layout Dispatcher
// ============================================================================
if (part == "01") part_01_base_hex_plate();
else if (part == "02") part_02_top_motion_plate();
else if (part == "03") part_03_servo_mount_bracket();
else if (part == "04") part_04_servo_horn_25mm();
else if (part == "05") part_05_rod_end_clevis_spacer();
else if (part == "06") part_06_base_leg_foot();
else {
    part_01_base_hex_plate();
    translate([0, 0, 175]) part_02_top_motion_plate();
    translate([190, 0, 0]) part_03_servo_mount_bracket();
    translate([190, 60, 0]) part_04_servo_horn_25mm();
    translate([190, 100, 0]) part_05_rod_end_clevis_spacer();
    translate([190, 140, 0]) part_06_base_leg_foot();
}
