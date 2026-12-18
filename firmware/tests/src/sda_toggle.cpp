// SDA toggle: switches GPIO 22 (SDA) between LOW and HIGH every 3 seconds, so you can follow
// it with a multimeter (DC volts, black probe on GND) and see how far the signal gets.
// Every point that is connected to GPIO 22 must follow the serial output: about 0 V on LOW,
// about 3.3 V on HIGH. A point that stays at 3.3 V on LOW is not connected to GPIO 22.
//
// SCL (GPIO 20) toggles the other way round as a control: if SCL follows at its points and
// SDA does not, the sketch is running and the fault is in the SDA connection only.
//
// Build/upload with the PlatformIO env "sda_toggle".

#include <Arduino.h>

constexpr uint32_t STEP_MS = 3000;

void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.printf("\n=== Toggle: SDA = GPIO %u, SCL = GPIO %u (opposite), %lu s per step ===\n", SDA,
                SCL, STEP_MS / 1000);
  pinMode(SDA, OUTPUT);
  pinMode(SCL, OUTPUT);
}

void loop() {
  digitalWrite(SDA, LOW);
  digitalWrite(SCL, HIGH);
  Serial.println("SDA LOW  (0 V)    SCL HIGH (3.3 V)");
  delay(STEP_MS);
  digitalWrite(SDA, HIGH);
  digitalWrite(SCL, LOW);
  Serial.println("SDA HIGH (3.3 V)  SCL LOW  (0 V)");
  delay(STEP_MS);
}
