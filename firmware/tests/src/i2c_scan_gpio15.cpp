// I2C scan with SDA on GPIO 15 instead of GPIO 22.
//
// Tests the workaround before soldering: hold a jumper wire between the SDA pin and the GPIO 15
// pin while this runs. It scans once per second and prints whether the RTC (0x68) answers.
// "FOUND" while the wire is held, "no answer" when you let go: the workaround works and the RTC
// chip is fine, so the wire can be soldered.
//
// GPIO 22 is left as an input (high impedance) the whole time, so it does not interfere if it
// is still partly connected to the SDA line.
//
// Build/upload with the PlatformIO env "i2c_scan_gpio15".

#include <Arduino.h>
#include <Wire.h>

constexpr uint8_t I2C_SDA = 15;  // workaround: SDA pin wired to GPIO 15
constexpr uint8_t I2C_SCL = SCL;  // GPIO 20, works as it is
constexpr uint8_t RTC_ADDR = 0x68;
constexpr uint32_t SCAN_INTERVAL_MS = 1000;

void setup() {
  Serial.begin(115200);
  delay(1500);

  pinMode(SDA, INPUT);  // GPIO 22: keep out of the way

  // Powers the onboard NeoPixel, STEMMA QT port and I2C pull-ups on the Feather V2.
  pinMode(NEOPIXEL_I2C_POWER, OUTPUT);
  digitalWrite(NEOPIXEL_I2C_POWER, HIGH);
  delay(10);

  Serial.printf("\n=== I2C scan: SDA = GPIO %u, SCL = GPIO %u, every %lu s ===\n", I2C_SDA,
                I2C_SCL, SCAN_INTERVAL_MS / 1000);
  Serial.println("Hold a wire between the SDA pin and the GPIO 15 pin.\n");
}

void loop() {
  static uint32_t scanNumber = 0;
  scanNumber++;

  // Start the bus fresh every scan: touching the wire on and off can leave it in a bad state.
  Wire.begin(I2C_SDA, I2C_SCL, 100000);

  Serial.printf("[%3lu] devices: ", scanNumber);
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
  Serial.printf("  ->  RTC 0x68: %s (code %u)\n", code == 0 ? "FOUND" : "no answer", code);

  Wire.end();
  delay(SCAN_INTERVAL_MS);
}
