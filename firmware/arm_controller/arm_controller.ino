/*
 * AR-6S | UNCOMPILED / PC-modeled starter code. Compile and calibrate on hardware.
 * Servos MUST use an external 5V–6V 10A PSU (6V 10A option). Common ground
 * to Arduino GND. NEVER power servos from Arduino 5V. Keep V+ and VCC separate.
 * Upload with motor power OFF. Support near home. Test ONE unloaded joint
 * at a time. First pulses can cause immediate motion. Use a physical V+ switch.
 * 115200 baud, LF: J,90,90,90,90,90,45 | HOME | STATUS | S (hold)
 */
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

Adafruit_PWMServoDriver driver(0x40);
// Channels: base, shoulder, elbow, wrist pitch, wrist roll, gripper.
// Provisional limits and pulse widths. Match each servo before fitting horns.
const uint8_t JOINTS = 6;
const float lowAngle[]  = {20, 30, 20, 20, 20, 40};
const float highAngle[] = {160, 150, 160, 160, 160, 120};
const float homePos[]   = {90, 90, 90, 90, 90, 90};
const float degPerSec[] = {60, 45, 60, 90, 120, 120};
const uint16_t minUs[]  = {1000, 1000, 1000, 1000, 1000, 1000};
const uint16_t maxUs[]  = {2000, 2000, 2000, 2000, 2000, 2000};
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
  if (fabs(goal - current) <= delta) return goal;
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
      char *end;
      angles[i] = strtod(p, &end);
      if (end == p || !isfinite(angles[i])) { Serial.println(F("ERR,number")); return; }
      p = end;
    }
    if (*p) { Serial.println(F("ERR,extra")); return; }
    setPose(angles);
  } else { Serial.println(F("ERR,cmd")); return; }
  Serial.println(F("OK"));
}

void readSerial() {
  for (uint8_t budget = 32; budget && Serial.available(); --budget) {
    char c = Serial.read();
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
