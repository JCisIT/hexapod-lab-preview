// ============================================================================
// AR-6S Serial Robot Arm — Parametric OpenSCAD Master Assembly & Parts
// Hexapod.info / Taedyn Robotics Lab
// Units: millimeters (mm) | Print orientation: Z = 0 flat on build plate
// ============================================================================
// Kinematic model: 130 mm upper arm + 120 mm forearm + 100 mm hand = 350 mm reach
// Shoulder axis Z = 88 mm above desk (22 mm pedestal + 8 mm deck + 58 mm riser)
// ============================================================================

$fn = 36;

// --- Selectable render target ("all" or specific part ID) ---
part = "all"; // ["all","01","02","03","04","05","06","07","08"]

// --- Global clearance & fastener parameters ---
tol_fit         = 0.20;   // FDM press-fit / bearing clearance
m22_tap_d       = 2.2;    // MG90D mounting screw hole
m25_clr_d       = 2.7;    // M2.5 horn bolt hole
m3_clr_d        = 3.2;    // M3 clearance hole
m3_mount_d      = 3.4;    // M3 loose mount hole
m4_clr_d        = 4.4;    // M4 desk clamp hole

// --- Standard servo envelopes (with FDM clearance) ---
std_servo_len   = 40.5;   // DS3225 / DS3218 / MG996R body length
std_servo_wid   = 20.5;   // DS3225 / DS3218 / MG996R body width
std_flange_span = 48.5;   // M3 mounting hole pitch along length
std_flange_y    = 10.0;   // M3 mounting hole pitch across width

mg90_len        = 23.0;   // MG90D micro servo body length
mg90_wid        = 12.5;   // MG90D micro servo body width
mg90_mount_span = 27.6;   // M2.2 mounting hole pitch

// --- Bearing & horn hardware ---
b608_od         = 22.2;   // 608ZZ press-fit bore (22 mm OD + 0.2 clearance)
b608_id         = 8.2;    // M8 kingbolt clearance bore
horn_25t_bcd    = 16.0;   // 25T round aluminum horn 4x M2.5 bolt circle
horn_recess_d   = 21.2;   // Recessed seat diameter for 25T round horn
spline_pass_d   = 6.2;    // Center spline boss clearance

// --- AR-6S link geometry ---
upper_arm_c2c   = 130.0;  // Exact shoulder-to-elbow center distance
forearm_c2c     = 120.0;  // Exact elbow-to-wrist center distance
shoulder_z_desk = 88.0;   // Shoulder shaft height above desk

// ============================================================================
// Helper Modules
// ============================================================================

module stadium_2d(x0, y0, x1, y1, r) {
    hull() {
        translate([x0, y0]) circle(r = r);
        translate([x1, y1]) circle(r = r);
    }
}

module rounded_rect_2d(w, h, r) {
    offset(r = r) square([w - 2*r, h - 2*r], center = true);
}

module horn_25t_holes_2d() {
    circle(d = spline_pass_d);
    for (k = [0:3]) {
        a = 45 + 90 * k;
        translate([(horn_25t_bcd/2)*cos(a), (horn_25t_bcd/2)*sin(a)])
            circle(d = m25_clr_d);
    }
}

// ============================================================================
// 01 · Base Pedestal (Ø120 x 22 mm)
// ============================================================================
module part_01_base_pedestal() {
    base_d     = 120.0;
    flange_h   = 12.0;
    collar_d   = 44.0;
    total_h    = 22.0;
    clamp_bcd  = 106.0;
    lazy_bcd   = 64.0;

    difference() {
        union() {
            cylinder(d = base_d, h = flange_h);
            translate([0, 0, flange_h])
                cylinder(d = collar_d, h = total_h - flange_h);
        }
        // Center 608ZZ bearing bore
        translate([0, 0, -0.5]) cylinder(d = b608_od, h = total_h + 1);
        // 4x M4 desk clamp holes
        for (k = [0:3]) {
            a = 45 + 90 * k;
            translate([(clamp_bcd/2)*cos(a), (clamp_bcd/2)*sin(a), -0.5])
                cylinder(d = m4_clr_d, h = flange_h + 1);
        }
        // 4x M3 lazy-Susan mount holes
        for (k = [0:3]) {
            a = 45 + 90 * k;
            translate([(lazy_bcd/2)*cos(a), (lazy_bcd/2)*sin(a), -0.5])
                cylinder(d = m3_mount_d, h = flange_h + 1);
        }
        // Wire pass-through slot
        translate([0, 0, -0.5])
            linear_extrude(height = flange_h + 1)
                stadium_2d(0, -33, 0, -45, 6.0);
    }
}

// ============================================================================
// 02 · Turret Shoulder Yoke (Ø76 x 86 mm, shoulder axis at Z_local = 66 mm)
// ============================================================================
module part_02_turret_shoulder_yoke() {
    deck_d     = 76.0;
    deck_h     = 8.0;
    yoke_gap   = 26.0;
    cheek_t    = 10.0;
    cheek_w    = 36.0;
    shaft_z    = 66.0;   // 22 mm pedestal + 66 mm = 88 mm above desk
    top_arch_z = 68.0;

    difference() {
        union() {
            cylinder(d = deck_d, h = deck_h);
            for (sx = [-1, 1]) {
                x0 = sx < 0 ? -(yoke_gap/2 + cheek_t) : (yoke_gap/2);
                translate([x0, -cheek_w/2, deck_h])
                    cube([cheek_t, cheek_w, top_arch_z - deck_h]);
                translate([x0, 0, top_arch_z])
                    rotate([0, 90, 0])
                        cylinder(d = cheek_w, h = cheek_t);
            }
        }
        // Turntable kingbolt, 25T base horn holes, and lazy-Susan ring
        translate([0, 0, -0.5]) cylinder(d = b608_id, h = deck_h + 1);
        for (k = [0:3]) {
            a = 45 + 90 * k;
            translate([8*cos(a), 8*sin(a), -0.5]) cylinder(d = m25_clr_d, h = deck_h + 1);
            translate([32*cos(a), 32*sin(a), -0.5]) cylinder(d = m3_mount_d, h = deck_h + 1);
        }
        // Left cheek: 40.5 x 20.5 mm DS3225 shoulder servo pocket + 4x M3 flange holes
        translate([-(yoke_gap/2 + cheek_t + 0.5), -std_servo_wid/2, shaft_z - 30.25])
            cube([cheek_t + 1, std_servo_wid, std_servo_len]);
        for (yc = [-std_flange_y/2, std_flange_y/2], zc = [shaft_z - 34.25, shaft_z + 14.25]) {
            translate([-(yoke_gap/2 + cheek_t + 0.5), yc, zc])
                rotate([0, 90, 0]) cylinder(d = m3_mount_d, h = cheek_t + 1);
        }
        // Right cheek: Ø22.2 mm 608ZZ idler bearing bore
        translate([yoke_gap/2 - 0.5, 0, shaft_z])
            rotate([0, 90, 0]) cylinder(d = b608_od, h = cheek_t + 1);
    }
}

// ============================================================================
// 03 · Upper Arm Link (130.0 mm C-to-C, 162 x 34 x 16 mm)
// ============================================================================
module part_03_upper_arm_130mm() {
    link_h = 16.0;
    c = upper_arm_c2c / 2;

    difference() {
        linear_extrude(height = link_h) {
            hull() {
                translate([-c, 0]) circle(r = 16.0);
                translate([ c, 0]) circle(r = 16.0);
                square([92.0, 34.0], center = true);
            }
        }
        // 3 lightening truss cutouts
        for (xc = [-31.0, 0.0, 31.0]) {
            translate([xc, 0, -0.5])
                linear_extrude(height = link_h + 1)
                    rounded_rect_2d(24.0, 19.0, 4.0);
        }
        // Both end hubs: Ø6.2 bore, 4x M2.5 horn bolts, Ø21.2 recessed seat
        for (cx = [-c, c]) {
            translate([cx, 0, -0.5])
                linear_extrude(height = link_h + 1) horn_25t_holes_2d();
            translate([cx, 0, 11.0])
                cylinder(d = horn_recess_d, h = 6.0);
        }
    }
}

// ============================================================================
// 04 · Forearm Link (120.0 mm C-to-C, 150 x 30 x 14 mm)
// ============================================================================
module part_04_forearm_120mm() {
    link_h  = 14.0;
    elbow_x = -forearm_c2c / 2; // -60.0
    wrist_x =  forearm_c2c / 2; // +60.0

    difference() {
        linear_extrude(height = link_h) {
            hull() {
                translate([elbow_x, 0]) circle(r = 13.5);
                translate([-44.0, -15.0]) square([117.0, 30.0]);
                translate([73.0, -13.5])  square([3.5, 27.0]);
            }
        }
        // 2 lightening cutouts
        for (xc = [-27.0, 3.0]) {
            translate([xc, 0, -0.5])
                linear_extrude(height = link_h + 1)
                    rounded_rect_2d(24.0, 17.0, 3.5);
        }
        // Elbow 25T horn mount + recess
        translate([elbow_x, 0, -0.5])
            linear_extrude(height = link_h + 1) horn_25t_holes_2d();
        translate([elbow_x, 0, 9.0])
            cylinder(d = horn_recess_d, h = 6.0);

        // Wrist MG996R servo pocket (shaft at X = +60.0)
        translate([wrist_x - 30.5, -std_servo_wid/2, -0.5])
            cube([std_servo_len, std_servo_wid, link_h + 1]);
        for (xc = [25.75, 73.75], yc = [-5.0, 5.0]) {
            translate([xc, yc, -0.5]) cylinder(d = m3_clr_d, h = link_h + 1);
        }
    }
}

// ============================================================================
// 05 · Wrist Clevis (48 x 32 x 24 mm)
// ============================================================================
module part_05_wrist_clevis() {
    difference() {
        union() {
            // End block X = +10..+24
            translate([10.0, -16.0, 0.0]) cube([14.0, 32.0, 24.0]);
            // Two clevis cheeks Y = -16..-12 and +12..+16
            for (sy = [-16.0, 12.0]) {
                translate([-12.0, sy, 0.0]) cube([22.0, 4.0, 24.0]);
                translate([-12.0, sy, 12.0]) rotate([-90, 0, 0]) cylinder(r = 12.0, h = 4.0);
            }
        }
        // MG90D micro-servo bay (23.0 x 12.5 mm) through end block + 2x M2.2 blind holes
        translate([9.5, -mg90_len/2, 12.0 - mg90_wid/2])
            cube([15.0, mg90_len, mg90_wid]);
        for (yc = [-13.8, 13.8]) {
            translate([14.0, yc, 12.0]) rotate([0, 90, 0]) cylinder(d = m22_tap_d, h = 10.5);
        }
        // M3 wrist pivot bores on both cheeks
        translate([-12.0, -16.5, 12.0]) rotate([-90, 0, 0]) cylinder(d = m3_clr_d, h = 33.0);
        // 2x M2.5 horn mount holes on -Y cheek
        for (xc = [-20.0, -4.0]) {
            translate([xc, -16.5, 12.0]) rotate([-90, 0, 0]) cylinder(d = m25_clr_d, h = 5.0);
        }
    }
}

// ============================================================================
// 06 · Parallel Gripper Body (64 x 42 x 16 mm)
// ============================================================================
module part_06_gripper_body() {
    body_h = 16.0;
    difference() {
        linear_extrude(height = body_h) rounded_rect_2d(64.0, 42.0, 5.0);
        // Central 23.0 x 12.5 mm MG90D bay + 2x M2.2 screws
        translate([-mg90_len/2, -mg90_wid/2, -0.5])
            cube([mg90_len, mg90_wid, body_h + 1]);
        for (xc = [-14.25, 14.25]) {
            translate([xc, 0, -0.5]) cylinder(d = m22_tap_d, h = body_h + 1);
        }
        // 4x Ø3.2 mm parallel linkage pivot holes (9.0 mm center spacing)
        for (xc = [-25.0, -16.0, 16.0, 25.0]) {
            translate([xc, 13.0, -0.5]) cylinder(d = m3_clr_d, h = body_h + 1);
        }
        // 4x M2.5 wrist flange mounting holes
        for (xc = [-18.0, -8.0, 8.0, 18.0]) {
            translate([xc, -14.0, -0.5]) cylinder(d = 2.8, h = body_h + 1);
        }
    }
}

// ============================================================================
// 07 · Gripper Jaw Pair (Left + Right 68 x 18 x 10 mm, 12 mm bed separation)
// ============================================================================
module single_jaw_2d() {
    pts = [
        [-30, 18], [30, 18], [34, 14], [34, 2],
        [32, 0], [29, 2.4], [26, 0], [23, 2.4], [20, 0],
        [17, 2.4], [14, 0], [11, 2.4], [8, 0], [5, 2.4],
        [2, 0], [-4, 0], [-4, 4], [-30, 4], [-34, 8], [-34, 14]
    ];
    difference() {
        polygon(pts);
        translate([-26, 11]) circle(d = m3_clr_d);
        translate([-17, 11]) circle(d = m3_clr_d);
    }
}

module part_07_gripper_jaw_pair() {
    linear_extrude(height = 10.0) {
        translate([0,  6.0]) single_jaw_2d();
        translate([0, -6.0]) mirror([0, 1]) single_jaw_2d();
    }
}

// ============================================================================
// 08 · Bench Electronics Tray (136 x 96 x 18 mm)
// ============================================================================
module part_08_electronics_tray() {
    difference() {
        union() {
            translate([-68, -48, 0]) cube([136, 96, 3]);
            difference() {
                translate([-68, -48, 3]) cube([136, 96, 15]);
                translate([-64, -44, 2.5]) cube([128, 88, 16]);
            }
        }
        // Standard Arduino UNO R3/R4 4-hole mounting pattern
        for (p = [[14.0, 2.54], [66.04, 7.62], [66.04, 35.56], [15.24, 50.8]]) {
            translate([-61 + p[0], -27 + p[1], -0.5]) cylinder(d = m3_clr_d, h = 4.0);
        }
        // Adafruit PCA9685 (#815) 55.9 x 19.1 mm footprint
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([32 + sx * 27.95, 12 + sy * 9.55, -0.5]) cylinder(d = m3_clr_d, h = 4.0);
        }
        // 12.2 mm panel hole for 10A E-stop toggle/rocker switch
        translate([36, -48.5, 10.5]) rotate([-90, 0, 0]) cylinder(d = 12.2, h = 5.0);
    }
}

// ============================================================================
// Layout Dispatcher
// ============================================================================
if (part == "01") part_01_base_pedestal();
else if (part == "02") part_02_turret_shoulder_yoke();
else if (part == "03") part_03_upper_arm_130mm();
else if (part == "04") part_04_forearm_120mm();
else if (part == "05") part_05_wrist_clevis();
else if (part == "06") part_06_gripper_body();
else if (part == "07") part_07_gripper_jaw_pair();
else if (part == "08") part_08_electronics_tray();
else {
    // Spread assembly preview across build plate
    translate([  0,   0, 0]) part_01_base_pedestal();
    translate([140,   0, 0]) part_02_turret_shoulder_yoke();
    translate([  0, 110, 0]) part_03_upper_arm_130mm();
    translate([180, 110, 0]) part_04_forearm_120mm();
    translate([-130, 30, 0]) part_05_wrist_clevis();
    translate([-130, 90, 0]) part_06_gripper_body();
    translate([-130, -50, 0]) part_07_gripper_jaw_pair();
    translate([140, -110, 0]) part_08_electronics_tray();
}
