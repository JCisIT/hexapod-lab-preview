#include <cassert>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

// Include standard C headers in global scope before opening firmware namespaces
// so include guards prevent re-declaring stdlib/string/math symbols inside namespaces.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define FIRMWARE_HOST_TEST 1

constexpr double PI = 3.14159265358979323846;
constexpr double DEG_TO_RAD = 0.01745329251994329577;
constexpr double RAD_TO_DEG = 57.29577951308232087680;

inline const char *F(const char *s) { return s; }

template <typename A, typename B, typename C>
constexpr A constrain(A amt, B low, C high) {
  const A lo = static_cast<A>(low);
  const A hi = static_cast<A>(high);
  return amt < lo ? lo : (amt > hi ? hi : amt);
}

static uint32_t gMockMillis = 0;
inline uint32_t millis() { return gMockMillis; }

struct MockWire {
  bool begun = false;
  void begin() { begun = true; }
};
static MockWire Wire;

struct MockSerial {
  unsigned long baud = 0;
  std::deque<char> rx;
  std::string tx;

  void begin(unsigned long b) { baud = b; }
  int available() const { return static_cast<int>(rx.size()); }
  int read() {
    if (rx.empty()) return -1;
    unsigned char c = static_cast<unsigned char>(rx.front());
    rx.pop_front();
    return static_cast<int>(c);
  }
  size_t print(char c) {
    tx.push_back(c);
    return 1;
  }
  size_t print(const char *s) {
    tx += s;
    return std::strlen(s);
  }
  size_t print(float v, int digits = 2) {
    char buf[64];
    std::snprintf(buf, sizeof(buf), "%.*f", digits, static_cast<double>(v));
    tx += buf;
    return std::strlen(buf);
  }
  size_t println() {
    tx.push_back('\n');
    return 1;
  }
  size_t println(const char *s) {
    size_t n = print(s);
    tx.push_back('\n');
    return n + 1;
  }

  // Test-harness helpers
  void feed(const std::string &s) {
    for (char c : s) rx.push_back(c);
  }
  std::vector<std::string> takeLines() {
    std::vector<std::string> lines;
    std::istringstream iss(tx);
    std::string line;
    while (std::getline(iss, line)) {
      if (!line.empty() && line.back() == '\r') line.pop_back();
      lines.push_back(line);
    }
    tx.clear();
    return lines;
  }
  void reset() {
    baud = 0;
    rx.clear();
    tx.clear();
  }
};
static MockSerial Serial;

struct Adafruit_PWMServoDriver {
  uint8_t address = 0x40;
  bool begun = false;
  bool beginReturn = true;
  float pwmFreq = 0.0f;
  uint32_t oscFreq = 0;
  uint16_t lastUs[16] = {};
  uint32_t writeCount[16] = {};
  uint32_t totalWrites = 0;

  explicit Adafruit_PWMServoDriver(uint8_t addr = 0x40) : address(addr) {}
  bool begin() {
    begun = beginReturn;
    return beginReturn;
  }
  void setPWMFreq(float freq) { pwmFreq = freq; }
  void setOscillatorFrequency(uint32_t freq) { oscFreq = freq; }
  void writeMicroseconds(uint8_t ch, uint16_t us) {
    assert(ch < 16);
    lastUs[ch] = us;
    ++writeCount[ch];
    ++totalWrites;
  }
};

namespace arm_fw {
#include "../firmware/arm_controller/arm_controller.ino"
}

namespace stewart_fw {
#include "../firmware/stewart_controller/stewart_controller.ino"
}

namespace {

void resetMockHost() {
  gMockMillis = 0;
  Wire.begun = false;
  Serial.reset();
}

template <typename LoopFn>
void stepMs(LoopFn loopFn, uint32_t durationMs, uint32_t tickMs = 20) {
  for (uint32_t elapsed = 0; elapsed < durationMs; elapsed += tickMs) {
    gMockMillis += tickMs;
    loopFn();
  }
}

template <typename LoopFn>
std::vector<std::string> sendCommand(LoopFn loopFn, const std::string &cmd) {
  Serial.feed(cmd);
  // Drain budget=32 chunks cleanly even for >32-byte invalid lines.
  do {
    gMockMillis += 20;
    loopFn();
  } while (Serial.available() > 0);
  return Serial.takeLines();
}

std::vector<float> parseStatusLine(const std::string &line) {
  assert(line.size() > 2 && line[0] == 'P' && line[1] == ',');
  std::vector<float> vals;
  std::istringstream iss(line.substr(2));
  std::string tok;
  while (std::getline(iss, tok, ',')) {
    vals.push_back(std::stof(tok));
  }
  assert(vals.size() == 6);
  return vals;
}

void assertNear(float a, float b, float tol, const char *label) {
  if (std::fabs(a - b) > tol) {
    std::cerr << "FAIL " << label << ": got " << a << ", expected " << b
              << " (tol " << tol << ")\n";
    std::abort();
  }
}

void testArmFirmware() {
  resetMockHost();
  arm_fw::setup();
  assert(Wire.begun);
  assert(Serial.baud == 115200);
  assertNear(arm_fw::driver.pwmFreq, 50.0f, 0.01f, "arm pwmFreq");
  assert(arm_fw::driver.totalWrites == 0);

  // Staggered boot: 6 joints initialize one every 500 ms before emitting READY.
  for (uint8_t j = 0; j < 6; ++j) {
    stepMs(arm_fw::loop, 480, 20);
    assert(arm_fw::driver.writeCount[j] == 0);
    assert(Serial.takeLines().empty());

    stepMs(arm_fw::loop, 20, 20);
    assert(arm_fw::driver.writeCount[j] == 1);
    assert(arm_fw::driver.lastUs[j] == 1500); // 90 deg in 1000..2000 us
    auto lines = Serial.takeLines();
    if (j < 5) {
      assert(lines.empty());
    } else {
      assert(lines.size() == 1 && lines[0] == "READY");
    }
  }

  // STATUS and ? return home positions.
  auto st = sendCommand(arm_fw::loop, "STATUS\n");
  assert(st.size() == 1 && st[0] == "P,90.0,90.0,90.0,90.0,90.0,90.0");
  auto qm = sendCommand(arm_fw::loop, "?\n");
  assert(qm.size() == 1 && qm[0] == "P,90.0,90.0,90.0,90.0,90.0,90.0");

  // Valid J command slews smoothly with stagger and converges within limits.
  auto ok = sendCommand(arm_fw::loop, "J,120,60,110,80,100,45\n");
  assert(ok.size() == 1 && ok[0] == "OK");

  // At +40 ms, joint 0 has started slewing while joint 5 (staggered +300 ms) has not.
  stepMs(arm_fw::loop, 40, 20);
  auto mid = parseStatusLine(sendCommand(arm_fw::loop, "STATUS\n")[0]);
  assert(mid[0] > 90.0f && mid[0] < 120.0f);
  assertNear(mid[5], 90.0f, 0.01f, "arm joint5 staggered delay");

  // Run enough ticks to finish full slew.
  stepMs(arm_fw::loop, 2000, 20);
  auto done = parseStatusLine(sendCommand(arm_fw::loop, "STATUS\n")[0]);
  const float expected1[6] = {120.0f, 60.0f, 110.0f, 80.0f, 100.0f, 45.0f};
  for (int i = 0; i < 6; ++i) {
    assertNear(done[i], expected1[i], 0.1f, "arm converged");
  }

  // Soft clamping check: out-of-range J values clamp to [lowAngle, highAngle].
  ok = sendCommand(arm_fw::loop, "J,0,180,10,170,5,170\n");
  assert(ok.size() == 1 && ok[0] == "OK");
  stepMs(arm_fw::loop, 4000, 20);
  auto clamped = parseStatusLine(sendCommand(arm_fw::loop, "STATUS\n")[0]);
  const float expectedClamp[6] = {20.0f, 150.0f, 20.0f, 160.0f, 20.0f, 120.0f};
  for (int i = 0; i < 6; ++i) {
    assertNear(clamped[i], expectedClamp[i], 0.1f, "arm clamped");
  }

  // S freezes mid-slew.
  ok = sendCommand(arm_fw::loop, "HOME\n");
  assert(ok.size() == 1 && ok[0] == "OK");
  stepMs(arm_fw::loop, 400, 20);
  auto stopOk = sendCommand(arm_fw::loop, "S\n");
  assert(stopOk.size() == 1 && stopOk[0] == "OK");
  auto frozenBefore = sendCommand(arm_fw::loop, "STATUS\n")[0];
  auto frozenVals = parseStatusLine(frozenBefore);
  assert(frozenVals[0] > 20.0f && frozenVals[0] < 90.0f);
  const uint32_t writesAtStop = arm_fw::driver.totalWrites;
  stepMs(arm_fw::loop, 2000, 20);
  assert(arm_fw::driver.totalWrites == writesAtStop);
  assert(sendCommand(arm_fw::loop, "STATUS\n")[0] == frozenBefore);

  // H returns to home.
  ok = sendCommand(arm_fw::loop, "H\n");
  assert(ok.size() == 1 && ok[0] == "OK");
  stepMs(arm_fw::loop, 2500, 20);
  assert(sendCommand(arm_fw::loop, "STATUS\n")[0] == "P,90.0,90.0,90.0,90.0,90.0,90.0");

  // Invalid lines emit exact ERR,* tokens.
  assert(sendCommand(arm_fw::loop, "J,90,90,90,90,90\n")[0] == "ERR,count");
  assert(sendCommand(arm_fw::loop, "J,90,90,abc,90,90,90\n")[0] == "ERR,number");
  assert(sendCommand(arm_fw::loop, "J,90,nan,90,90,90,90\n")[0] == "ERR,number");
  assert(sendCommand(arm_fw::loop, "J,90,90,90,90,90,90,90\n")[0] == "ERR,extra");
  assert(sendCommand(arm_fw::loop, "J,90,90,90,90,90,90xyz\n")[0] == "ERR,extra");
  assert(sendCommand(arm_fw::loop, "BOGUS\n")[0] == "ERR,cmd");
  assert(sendCommand(arm_fw::loop, std::string(70, 'A') + "\n")[0] == "ERR,line");

  std::cout << "[PASS] AR-6S arm_controller.ino tests passed.\n";
}

void testStewartFirmware() {
  resetMockHost();
  stewart_fw::setup();
  assert(Wire.begun);
  assert(Serial.baud == 115200);
  assertNear(stewart_fw::driver.pwmFreq, 50.0f, 0.01f, "stewart pwmFreq");
  assert(stewart_fw::driver.totalWrites == 0);

  // Staggered boot emits READY after all 6 legs initialize.
  for (uint8_t j = 0; j < 6; ++j) {
    stepMs(stewart_fw::loop, 500, 20);
    assert(stewart_fw::driver.writeCount[j] == 1);
    auto lines = Serial.takeLines();
    if (j < 5) {
      assert(lines.empty());
    } else {
      assert(lines.size() == 1 && lines[0] == "READY");
    }
  }

  // Neutral pose P,0,0,0,0,0,0 solves all 6 legs symmetrically inside [30, 150].
  auto ok = sendCommand(stewart_fw::loop, "P,0,0,0,0,0,0\n");
  assert(ok.size() == 1 && ok[0] == "OK");
  stepMs(stewart_fw::loop, 1000, 20);
  auto neutral = parseStatusLine(sendCommand(stewart_fw::loop, "STATUS\n")[0]);
  for (int i = 0; i < 6; ++i) {
    assert(neutral[i] >= 30.0f && neutral[i] <= 150.0f);
  }
  assertNear(neutral[0], neutral[2], 0.15f, "stewart neutral even symmetry 0-2");
  assertNear(neutral[2], neutral[4], 0.15f, "stewart neutral even symmetry 2-4");
  assertNear(neutral[1], neutral[3], 0.15f, "stewart neutral odd symmetry 1-3");
  assertNear(neutral[3], neutral[5], 0.15f, "stewart neutral odd symmetry 3-5");
  assertNear(neutral[0] + neutral[1], 180.0f, 0.2f, "stewart mirrored pairs");

  // Tilted pose P,0,0,0,8,-8,0 returns OK and converges to analytical IK angles.
  ok = sendCommand(stewart_fw::loop, "P,0,0,0,8,-8,0\n");
  assert(ok.size() == 1 && ok[0] == "OK");
  stepMs(stewart_fw::loop, 2000, 20);
  auto tilted = parseStatusLine(sendCommand(stewart_fw::loop, "?\n")[0]);
  const float expectedTilt[6] = {65.751f, 141.462f, 63.200f, 58.806f, 126.434f, 97.083f};
  for (int i = 0; i < 6; ++i) {
    assertNear(tilted[i], expectedTilt[i], 0.15f, "stewart tilted pose");
  }

  // Impossible heave P,0,0,120,0,0,0 returns ERR,reach and leaves previous targets untouched.
  auto errHeave = sendCommand(stewart_fw::loop, "P,0,0,120,0,0,0\n");
  assert(errHeave.size() == 1 && errHeave[0] == "ERR,reach");
  // Also reject tilt exceeding soft limits / reachability.
  auto errTilt = sendCommand(stewart_fw::loop, "P,0,0,0,15,15,0\n");
  assert(errTilt.size() == 1 && errTilt[0] == "ERR,reach");

  stepMs(stewart_fw::loop, 1000, 20);
  auto afterErr = parseStatusLine(sendCommand(stewart_fw::loop, "STATUS\n")[0]);
  for (int i = 0; i < 6; ++i) {
    assertNear(afterErr[i], tilted[i], 0.05f, "stewart untouched after ERR,reach");
  }

  // Vision bridge output pose is also reachable and returns OK.
  ok = sendCommand(stewart_fw::loop, "P,0,0,0,-6.75,-8.25,0\n");
  assert(ok.size() == 1 && ok[0] == "OK");

  // S freezes mid-slew.
  stepMs(stewart_fw::loop, 200, 20);
  assert(sendCommand(stewart_fw::loop, "S\n")[0] == "OK");
  auto frozenLine = sendCommand(stewart_fw::loop, "STATUS\n")[0];
  const uint32_t writesFrozen = stewart_fw::driver.totalWrites;
  stepMs(stewart_fw::loop, 1500, 20);
  assert(stewart_fw::driver.totalWrites == writesFrozen);
  assert(sendCommand(stewart_fw::loop, "STATUS\n")[0] == frozenLine);

  // Direct J,90,90,90,90,90,90 calibration works and centers all servos at 1500 us.
  ok = sendCommand(stewart_fw::loop, "J,90,90,90,90,90,90\n");
  assert(ok.size() == 1 && ok[0] == "OK");
  stepMs(stewart_fw::loop, 2000, 20);
  assert(sendCommand(stewart_fw::loop, "STATUS\n")[0] == "P,90.0,90.0,90.0,90.0,90.0,90.0");
  for (int i = 0; i < 6; ++i) {
    assert(stewart_fw::driver.lastUs[i] == 1500);
  }

  // J clamps to soft limits [25, 155] and then P,0,0,0,0,0,0 slews back to neutral.
  ok = sendCommand(stewart_fw::loop, "J,0,180,25,155,10,170\n");
  assert(ok.size() == 1 && ok[0] == "OK");
  stepMs(stewart_fw::loop, 2000, 20);
  auto jClamped = parseStatusLine(sendCommand(stewart_fw::loop, "STATUS\n")[0]);
  const float expectedJClamp[6] = {25.0f, 155.0f, 25.0f, 155.0f, 25.0f, 155.0f};
  for (int i = 0; i < 6; ++i) {
    assertNear(jClamped[i], expectedJClamp[i], 0.1f, "stewart J clamped");
  }

  // All vision bridge --sim output poses solve cleanly inside IK limits.
  for (const char *cmd : {
           "P,0,0,0,0.00,-4.50,0\n",
           "P,0,0,0,5.25,3.75,0\n",
           "P,0,0,0,-6.75,-8.25,0\n",
           "P,0,0,0,0.00,0.00,0\n",
       }) {
    assert(sendCommand(stewart_fw::loop, cmd)[0] == "OK");
  }
  stepMs(stewart_fw::loop, 2000, 20);
  auto backNeutral = parseStatusLine(sendCommand(stewart_fw::loop, "STATUS\n")[0]);
  for (int i = 0; i < 6; ++i) {
    assertNear(backNeutral[i], neutral[i], 0.1f, "stewart P,0,0,0,0,0,0 return");
  }

  // HOME and H return to neutral IK pose after displacement.
  assert(sendCommand(stewart_fw::loop, "J,90,90,90,90,90,90\n")[0] == "OK");
  stepMs(stewart_fw::loop, 500, 20);
  assert(sendCommand(stewart_fw::loop, "HOME\n")[0] == "OK");
  stepMs(stewart_fw::loop, 1000, 20);
  auto backHome = parseStatusLine(sendCommand(stewart_fw::loop, "STATUS\n")[0]);
  for (int i = 0; i < 6; ++i) {
    assertNear(backHome[i], neutral[i], 0.1f, "stewart HOME");
  }
  assert(sendCommand(stewart_fw::loop, "H\n")[0] == "OK");

  // Invalid lines emit exact ERR,* tokens for both P and J commands.
  assert(sendCommand(stewart_fw::loop, "P,0,0,0\n")[0] == "ERR,count");
  assert(sendCommand(stewart_fw::loop, "P,0,0,x,0,0,0\n")[0] == "ERR,number");
  assert(sendCommand(stewart_fw::loop, "P,0,0,0,0,0,0,1\n")[0] == "ERR,extra");
  assert(sendCommand(stewart_fw::loop, "J,90,90\n")[0] == "ERR,count");
  assert(sendCommand(stewart_fw::loop, "J,90,nan,90,90,90,90\n")[0] == "ERR,number");
  assert(sendCommand(stewart_fw::loop, "J,90,90,90,90,90,90,90\n")[0] == "ERR,extra");
  assert(sendCommand(stewart_fw::loop, "UNKNOWN\n")[0] == "ERR,cmd");
  assert(sendCommand(stewart_fw::loop, std::string(70, 'B') + "\n")[0] == "ERR,line");

  std::cout << "[PASS] HEX-6P stewart_controller.ino tests passed.\n";
}

} // namespace

int main() {
  testArmFirmware();
  testStewartFirmware();
  std::cout << "[PASS] All dual Arduino firmware C++17 tests passed.\n";
  return 0;
}
