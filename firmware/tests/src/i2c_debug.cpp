// I2C debug: works out why the PCF8523 RTC on the Adalogger FeatherWing does not answer.
//
// Runs once after RESET (serial monitor at 115200 baud). Steps:
//   1. Idle levels of SDA and SCL with different internal pull settings.
//   2. Rise time: pull each line low, let go, time how long it takes to read HIGH again.
//   3. Bus recovery: 9 clock pulses + STOP, frees a chip that is stuck mid-transfer.
//   4. I2C scan at 100 kHz and 10 kHz, with the answer code of the RTC.
//   5. Multimeter holds: the lines are held in a fixed state for a few seconds so you can
//      measure them (DC volts, black probe on GND, red probe on the RTC pin).
//
// Uses the board's default pins (SDA = GPIO 22, SCL = GPIO 20).
// Build/upload with the PlatformIO env "i2c_debug".

#include <Arduino.h>
#include <Wire.h>

constexpr uint8_t RTC_ADDR = 0x68;
constexpr uint32_t HOLD_SECONDS = 10;

// On the Feather V2 this pin switches power to the NeoPixel, STEMMA QT and I2C pull-ups.
static void pullupPower(bool on) {
  pinMode(NEOPIXEL_I2C_POWER, OUTPUT);
  digitalWrite(NEOPIXEL_I2C_POWER, on ? HIGH : LOW);
  delay(20);
}

static const char* level(uint8_t pin) { return digitalRead(pin) ? "HIGH" : "LOW"; }

static void readLines(const char* label, uint8_t mode) {
  pinMode(SDA, mode);
  pinMode(SCL, mode);
  delay(5);
  Serial.printf("    %-40s SDA %-4s  SCL %s\n", label, level(SDA), level(SCL));
}

// Times include the pinMode() call itself (some tens of us): compare SDA with SCL, they
// should be about the same.
static void riseTime(uint8_t pin, const char* name, uint8_t releaseMode, const char* how) {
  pinMode(pin, OUTPUT);
  digitalWrite(pin, LOW);
  delayMicroseconds(50);
  const uint32_t start = micros();
  pinMode(pin, releaseMode);
  while (!digitalRead(pin) && micros() - start < 5000) {
  }
  const uint32_t us = micros() - start;
  if (digitalRead(pin)) {
    Serial.printf("    %s, %-28s back HIGH after %lu us\n", name, how, us);
  } else {
    Serial.printf("    %s, %-28s still LOW after 5 ms (something holds it down)\n", name, how);
  }
  pinMode(pin, INPUT);
}

static void busRecovery() {
  pinMode(SDA, INPUT);
  digitalWrite(SCL, HIGH);
  pinMode(SCL, OUTPUT_OPEN_DRAIN);
  for (int i = 0; i < 9; i++) {
    digitalWrite(SCL, LOW);
    delayMicroseconds(10);
    digitalWrite(SCL, HIGH);
    delayMicroseconds(10);
  }
  // STOP condition: SDA goes from LOW to HIGH while SCL is HIGH.
  digitalWrite(SCL, LOW);
  delayMicroseconds(10);
  digitalWrite(SDA, LOW);
  pinMode(SDA, OUTPUT_OPEN_DRAIN);
  delayMicroseconds(10);
  digitalWrite(SCL, HIGH);
  delayMicroseconds(10);
  digitalWrite(SDA, HIGH);
  delayMicroseconds(10);
  pinMode(SDA, INPUT);
  pinMode(SCL, INPUT);
}

static const char* explain(uint8_t code) {
  switch (code) {
    case 0: return "OK, the RTC answers";
    case 2: return "no answer: the bus works, but no chip at this address responds";
    case 5: return "timeout: a line is stuck, the bus itself does not work";
    default: return "bus error: the lines do not behave like a working I2C bus";
  }
}

static void scan(uint32_t hz) {
  Wire.begin(SDA, SCL, hz);
  Serial.printf("    scan at %lu kHz, devices found: ", hz / 1000);
  int found = 0;
  for (uint8_t addr = 1; addr < 127; addr++) {
    Wire.beginTransmission(addr);
    if (Wire.endTransmission() == 0) {
      Serial.printf("0x%02X ", addr);
      found++;
    }
  }
  if (found == 0) Serial.print("none");
  Wire.beginTransmission(RTC_ADDR);
  const uint8_t code = Wire.endTransmission();
  Serial.printf("\n    RTC 0x68 answer code: %u = %s\n", code, explain(code));
  Wire.end();
}

static void hold(const char* what) {
  Serial.printf("\n    MEASURE NOW (%lu s): %s\n    ", HOLD_SECONDS, what);
  for (uint32_t s = HOLD_SECONDS; s > 0; s--) {
    Serial.printf("%lu ", s);
    delay(1000);
  }
  Serial.println();
}

void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.printf("\n=== I2C debug: SDA = GPIO %u, SCL = GPIO %u ===\n", SDA, SCL);

  Serial.println("\n[1] Idle levels (expected: HIGH everywhere while pull-up power is on)");
  pullupPower(true);
  readLines("pull-up power ON,  no internal pull", INPUT);
  readLines("pull-up power ON,  internal pull-down", INPUT_PULLDOWN);
  readLines("pull-up power ON,  internal pull-up", INPUT_PULLUP);
  pullupPower(false);
  readLines("pull-up power OFF, internal pull-down", INPUT_PULLDOWN);
  readLines("pull-up power OFF, internal pull-up", INPUT_PULLUP);
  pullupPower(true);

  Serial.println("\n[2] Rise time (expected: SDA about the same as SCL)");
  riseTime(SDA, "SDA", INPUT, "board pull-ups only:");
  riseTime(SCL, "SCL", INPUT, "board pull-ups only:");
  riseTime(SDA, "SDA", INPUT_PULLUP, "plus internal pull-up:");
  riseTime(SCL, "SCL", INPUT_PULLUP, "plus internal pull-up:");

  Serial.println("\n[3] Bus recovery (9 clocks + STOP), then idle levels again");
  busRecovery();
  readLines("after recovery, internal pull-down", INPUT_PULLDOWN);

  Serial.println("\n[4] I2C scan");
  scan(100000);
  scan(10000);

  Serial.println("\n[5] Multimeter (DC volts, black probe on GND)");
  pinMode(SDA, INPUT);
  pinMode(SCL, INPUT);
  hold("lines released. RTC pin 5 (SDA) and pin 6 (SCL): both should read about 3.3 V");
  // Driving LOW proves the connection: a line that is not connected to the ESP32 pin stays at
  // 3.3 V through its pull-up, whatever the ESP32 does.
  pinMode(SDA, OUTPUT);
  digitalWrite(SDA, LOW);
  hold("SDA driven LOW by the ESP32. RTC pin 5: should read about 0 V");
  pinMode(SDA, INPUT);
  pinMode(SCL, OUTPUT);
  digitalWrite(SCL, LOW);
  hold("SCL driven LOW by the ESP32 (comparison). RTC pin 6: should read about 0 V");
  pinMode(SCL, INPUT);

  Serial.println("\n=== Done. Press RESET to run again. ===");
}

void loop() {}
