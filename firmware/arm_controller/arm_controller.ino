/*
 * AR-6S | 6-Channel Serial Arm Firmware (Arduino UNO R3/R4 + PCA9685 @ 0x40).
 *
 * HARDWARE SAFETY RULES (READ BEFORE POWERING ON):
 * - Servos MUST use an external 5V-6V 10A PSU. NEVER power servos from Arduino 5V.
 * - Tie PSU (-) to PCA9685 terminal (-) and Arduino GND to PCA9685 GND header (common GND).
 * - Keep V+ and VCC strictly separate. Fit a >=10A DC physical V+ cutoff switch (E-stop).
 * - Upload firmware with motor power OFF. Support the arm near home before enabling V+.
 * - Calibrate ONE unloaded joint at a time at 90 deg (1500 us) before fitting horns.
 * - Cut V+ power immediately if any servo buzzes, binds, or runs hot.
 *
 * Serial protocol: 115200 baud, LF (\n):
 *   J,j0,j1,j2,j3,j4,j5 | HOME | H | STATUS | ? | S (hold)
 */
#ifndef FIRMWARE_HOST_TEST
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#endif
#include <stdlib.h>
#include <string.h>
#include <math.h>

Adafruit_PWMServoDriver driver(0x40);
// Channels 0..5: base, shoulder, elbow, wrist pitch, wrist roll, gripper.
// Provisional limits and pulse widths. Match each unloaded servo before fitting horns.
const uint8_t JOINTS = 6;
const float lowAngle[]  = {20, 30, 20, 20, 20, 40};
const float highAngle[] = {160, 150, 160, 160, 160, 120};
const float homePos[]   = {90, 90, 90, 90, 90, 90};
const float degPerSec[] = {60, 45, 60, 90, 120, 120};

// Active default: conservative 1000-2000 us bench-safe window (prevents end-stop slamming).
// Keep 1500 us centered at 90 deg; widen per channel ONLY after unloaded stop tests.
const uint16_t minUs[]  = {1000, 1000, 1000, 1000, 1000, 1000};
const uint16_t maxUs[]  = {2000, 2000, 2000, 2000, 2000, 2000};

// --- Calibration Preset: Tier Low (MG996R ch0-3 + MG90S ch4-5) ---
// Uncomment and replace active minUs/maxUs after verifying unloaded endpoints:
// const uint16_t minUs[]  = {600, 600, 600, 600, 600, 600};
// const uint16_t maxUs[]  = {2400, 2400, 2400, 2400, 2400, 2400};

// --- Calibration Preset: Tier Medium (DS3218 ch0,2 + DS3225 ch1 + MG996R ch3 + MG90D ch4-5) ---
// DS3218/DS3225 180-deg servos span ~500-2500 us; MG90D turns ~90 deg on 1000-2000 us
// and needs ~750-2250 us (or tuned per unit) for wider wrist/gripper travel:
// const uint16_t minUs[]  = {500, 500, 500, 600, 750, 750};
// const uint16_t maxUs[]  = {2500, 2500, 2500, 2400, 2250, 2250};

float positionDeg[JOINTS], target[JOINTS];
uint32_t startAt[JOINTS], lastTick;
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

void setPose(const float *angles) {
  uint32_t now = millis();
  uint8_t slot = 0;
  for (uint8_t i = 0; i < JOINTS; ++i) {
    float next = constrain(angles[i], lowAngle[i], highAngle[i]);
    if (positionDeg[i] == target[i] && next != target[i])
      startAt[i] = now + 60UL * slot++;
    target[i] = next;
  }
}

void parseLine(char *s) {
  if (!strcmp(s, "STATUS") || !strcmp(s, "?")) {
    Serial.print('P'); // Commanded position only. No encoder feedback.
    for (uint8_t i = 0; i < JOINTS; ++i) {
      Serial.print(',');
      Serial.print(positionDeg[i], 1);
    }
    Serial.println();
    return;
  }
  if (!strcmp(s, "HOME") || !strcmp(s, "H")) setPose(homePos);
  else if (!strcmp(s, "S")) setPose(positionDeg);
  else if (s[0] == 'J' && s[1] == ',') {
    float angles[JOINTS];
    char *p = s + 1;
    for (uint8_t i = 0; i < JOINTS; ++i) {
      if (*p != ',') { Serial.println(F("ERR,count")); return; }
      ++p;
      char *end = nullptr;
      double parsed = strtod(p, &end);
      float angle = (float)parsed;
      if (end == p || !isfinite(parsed) || !isfinite(angle)) {
        Serial.println(F("ERR,number"));
        return;
      }
      angles[i] = angle;
      p = end;
    }
    if (*p) { Serial.println(F("ERR,extra")); return; }
    setPose(angles);
  } else { Serial.println(F("ERR,cmd")); return; }
  Serial.println(F("OK"));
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
  for (uint8_t i = 0; i < JOINTS; ++i)
    positionDeg[i] = target[i] = homePos[i];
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
    positionDeg[i] = stepTowards(positionDeg[i], target[i], degPerSec[i] * 0.02f);
    startAt[i] = now;
    outputJoint(i);
  }
}
