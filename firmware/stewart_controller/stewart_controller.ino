/*
 * HEX-6P | Closed-Form Rotary Stewart Platform Controller (Arduino UNO R3/R4 + PCA9685 @ 0x40).
 *
 * HARDWARE SAFETY RULES (READ BEFORE POWERING ON):
 * - Servos MUST use an external 5V-6V 10A PSU. NEVER power servos from Arduino 5V.
 * - Tie PSU (-) to PCA9685 terminal (-) and Arduino GND to PCA9685 GND header (common GND).
 * - Keep V+ and VCC strictly separate. Fit a >=10A DC physical V+ cutoff switch (E-stop).
 * - Upload firmware with motor power OFF. Disconnect push-rods before initial horn bring-up.
 * - Use an identical set of 6 servos (MG996R or DS3218). Calibrate ONE unloaded servo at a
 *   time at 90 deg (send J,90,90,90,90,90,90 -> 1500 us), fit horns horizontally, then send
 *   HOME before attaching push-rods. Verify mirrored pairs and ball-joint swing.
 * - Cut V+ power immediately if any servo buzzes, binds, or runs hot.
 *
 * Channels 0..5 -> Legs 1..6.
 * Serial protocol: 115200 baud, LF (\n):
 *   P,dx,dy,dz,roll,pitch,yaw  (mm, mm, mm, deg, deg, deg) -> IK move or ERR,reach
 *   J,j0,j1,j2,j3,j4,j5        (deg) -> direct calibration move clamped to [25, 155]
 *   HOME | H                   -> move to neutral (0,0,0,0,0,0) via IK
 *   S                          -> hold current commanded angles immediately
 *   STATUS | ?                 -> reply P,a0,a1,a2,a3,a4,a5
 */
#ifndef FIRMWARE_HOST_TEST
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#endif
#include <stdlib.h>
#include <string.h>
#include <math.h>

Adafruit_PWMServoDriver driver(0x40);

const uint8_t JOINTS = 6;
const float R_BASE = 125.0f;
const float R_TOP  = 90.0f;
const float H_HOME = 145.0f;
const float HORN_A = 25.0f;
const float ROD_S  = 155.0f;
const float SOFT_MIN_DEG = 25.0f;
const float SOFT_MAX_DEG = 155.0f;
const float DEG_PER_SEC  = 90.0f;

// Active default: conservative 1000-2000 us bench-safe endpoints (1500 us = 90 deg).
// For true mechanical horn degrees matching IK alpha, calibrate minUs/maxUs on unloaded
// servos before attaching push-rods:
const uint16_t minUs[JOINTS] = {1000, 1000, 1000, 1000, 1000, 1000};
const uint16_t maxUs[JOINTS] = {2000, 2000, 2000, 2000, 2000, 2000};

// --- Calibration Preset: 6x MG996R (widen carefully from 1000-2000 us if end-stops allow) ---
// const uint16_t minUs[JOINTS] = {600, 600, 600, 600, 600, 600};
// const uint16_t maxUs[JOINTS] = {2400, 2400, 2400, 2400, 2400, 2400};

// --- Calibration Preset: 6x DS3218 180-deg (500-2500 us full 180-deg datasheet span) ---
// const uint16_t minUs[JOINTS] = {500, 500, 500, 500, 500, 500};
// const uint16_t maxUs[JOINTS] = {2500, 2500, 2500, 2500, 2500, 2500};

float positionDeg[JOINTS], target[JOINTS];
uint32_t startAt[JOINTS], lastTick = 0;
uint8_t initialized = 0;
char line[64];
uint8_t used = 0;
bool invalid = false;

void outputJoint(uint8_t i) {
  float width = minUs[i] + (maxUs[i] - minUs[i]) * positionDeg[i] / 180.0f;
  driver.writeMicroseconds(i, (uint16_t)(width + 0.5f));
}

float stepTowards(float current, float goal, float delta) {
  if (fabsf(goal - current) <= delta) return goal;
  return current + (goal > current ? delta : -delta);
}

void setTargets(const float *angles) {
  uint32_t now = millis();
  uint8_t slot = 0;
  for (uint8_t i = 0; i < JOINTS; ++i) {
    float next = constrain(angles[i], SOFT_MIN_DEG, SOFT_MAX_DEG);
    if (positionDeg[i] == target[i] && next != target[i]) {
      startAt[i] = now + 60UL * slot++;
    }
    target[i] = next;
  }
}

bool solveStewartIK(float dx, float dy, float dz,
                    float rollDeg, float pitchDeg, float yawDeg,
                    float *outDeg) {
  const float degToRad = (float)DEG_TO_RAD;
  const float radToDeg = (float)RAD_TO_DEG;
  const float piHalf = (float)PI * 0.5f;

  const float r = rollDeg * degToRad;
  const float p = pitchDeg * degToRad;
  const float y = yawDeg * degToRad;

  const float sr = sinf(r), cr = cosf(r);
  const float sp = sinf(p), cp = cosf(p);
  const float sy = sinf(y), cy = cosf(y);

  for (uint8_t i = 0; i < JOINTS; ++i) {
    const float sign = (i % 2) ? 1.0f : -1.0f;
    const float a = (60.0f * (float)i - 18.0f * sign) * degToRad;
    const float b = (60.0f * (float)i + 18.0f * sign) * degToRad;

    const float bx = R_BASE * cosf(a);
    const float by = R_BASE * sinf(a);
    const float ax = R_TOP * cosf(b);
    const float ay = R_TOP * sinf(b);

    // Rz(yaw) * Ry(pitch) * Rx(roll) applied to local top anchor (ax, ay, 0).
    const float qx = cp * ax + sp * sr * ay;
    const float qy = cr * ay;
    const float wx = dx + cy * qx - sy * qy;
    const float wy = dy + sy * qx + cy * qy;
    const float wz = H_HOME + dz - sp * ax + cp * sr * ay;

    const float lx = wx - bx;
    const float ly = wy - by;
    const float lz = wz; // Bz = 0

    const float beta = a + sign * piHalf;
    const float L = (lx * lx + ly * ly + lz * lz) - (ROD_S * ROD_S - HORN_A * HORN_A);
    const float M = 2.0f * HORN_A * lz;
    const float N = 2.0f * HORN_A * (cosf(beta) * lx + sinf(beta) * ly);
    const float hypotMN = sqrtf(M * M + N * N);

    if (!isfinite(L) || !isfinite(hypotMN) || hypotMN < 1e-4f || fabsf(L) > hypotMN) {
      return false;
    }

    const float ratio = constrain(L / hypotMN, -1.0f, 1.0f);
    const float alpha = asinf(ratio) - atan2f(N, M);
    const float servoDeg = 90.0f + sign * (alpha * radToDeg);

    if (!isfinite(servoDeg) || servoDeg < SOFT_MIN_DEG || servoDeg > SOFT_MAX_DEG) {
      return false;
    }
    outDeg[i] = servoDeg;
  }
  return true;
}

bool parseSixFloats(char *p, float *out) {
  for (uint8_t i = 0; i < JOINTS; ++i) {
    if (*p != ',') { Serial.println(F("ERR,count")); return false; }
    ++p;
    char *end = nullptr;
    double parsed = strtod(p, &end);
    float fval = (float)parsed;
    if (end == p || !isfinite(parsed) || !isfinite(fval)) {
      Serial.println(F("ERR,number"));
      return false;
    }
    out[i] = fval;
    p = end;
  }
  if (*p != '\0') { Serial.println(F("ERR,extra")); return false; }
  return true;
}

void parseLine(char *s) {
  if (!strcmp(s, "STATUS") || !strcmp(s, "?")) {
    Serial.print('P'); // Commanded servo angles only. No encoder feedback.
    for (uint8_t i = 0; i < JOINTS; ++i) {
      Serial.print(',');
      Serial.print(positionDeg[i], 1);
    }
    Serial.println();
    return;
  }
  if (!strcmp(s, "S")) {
    setTargets(positionDeg);
    Serial.println(F("OK"));
    return;
  }
  if (!strcmp(s, "HOME") || !strcmp(s, "H")) {
    float homeDeg[JOINTS];
    if (!solveStewartIK(0.0f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f, homeDeg)) {
      Serial.println(F("ERR,reach"));
      return;
    }
    setTargets(homeDeg);
    Serial.println(F("OK"));
    return;
  }
  if (s[0] == 'P' && s[1] == ',') {
    float pose[JOINTS];
    float solved[JOINTS];
    if (!parseSixFloats(s + 1, pose)) return;
    if (!solveStewartIK(pose[0], pose[1], pose[2], pose[3], pose[4], pose[5], solved)) {
      Serial.println(F("ERR,reach"));
      return;
    }
    setTargets(solved);
    Serial.println(F("OK"));
    return;
  }
  if (s[0] == 'J' && s[1] == ',') {
    float angles[JOINTS];
    if (!parseSixFloats(s + 1, angles)) return;
    setTargets(angles);
    Serial.println(F("OK"));
    return;
  }
  Serial.println(F("ERR,cmd"));
}

void readSerial() {
  for (uint8_t budget = 32; budget && Serial.available(); --budget) {
    char c = (char)Serial.read();
    if (c == '\n') {
      line[used] = 0;
      if (invalid) Serial.println(F("ERR,line"));
      else if (used) parseLine(line);
      used = 0;
      invalid = false;
    } else if (c != '\r') {
      if (used < sizeof(line) - 1 && c >= ' ' && c <= '~') line[used++] = c;
      else invalid = true; // Discard entire invalid line through LF.
    }
  }
}

void setup() {
  Serial.begin(115200);
  Wire.begin();
  if (!driver.begin()) {
    Serial.println(F("ERR,PCA9685"));
    while (true) {}
  }
  driver.setPWMFreq(50);
  float homeDeg[JOINTS];
  if (!solveStewartIK(0.0f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f, homeDeg)) {
    for (uint8_t i = 0; i < JOINTS; ++i) homeDeg[i] = 90.0f;
  }
  for (uint8_t i = 0; i < JOINTS; ++i) {
    positionDeg[i] = target[i] = homeDeg[i];
  }
  lastTick = millis();
}

void loop() {
  uint32_t now = millis();
  if (initialized < JOINTS) {
    if (now - lastTick >= 500) {
      lastTick = now;
      outputJoint(initialized++);
      if (initialized == JOINTS) {
        while (Serial.available()) Serial.read();
        Serial.println(F("READY"));
      }
    }
    return;
  }
  readSerial();
  now = millis();
  if (now - lastTick < 20) return;
  lastTick = now;
  for (uint8_t i = 0; i < JOINTS; ++i) {
    if (positionDeg[i] == target[i] || (int32_t)(now - startAt[i]) < 0) continue;
    positionDeg[i] = stepTowards(positionDeg[i], target[i], DEG_PER_SEC * 0.02f);
    startAt[i] = now;
    outputJoint(i);
  }
}
