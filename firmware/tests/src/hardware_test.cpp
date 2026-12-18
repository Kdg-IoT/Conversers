// Hardware test: checks the soldering of the Adalogger FeatherWing and the RGB LED.
//
//   1. I2C scan: the PCF8523 RTC must answer at 0x68.
//   2. RTC: reads the time and checks that the clock is ticking.
//   3. SD card: mounts the card, writes a file, reads it back and deletes it.
//   4. RGB LED: cycles red, green, blue, white so you can check every leg.
//
// Open the serial monitor at 115200 baud. Press the RESET button to run again.

#include <Arduino.h>
#include <SD.h>
#include <SPI.h>
#include <Wire.h>

// ---------------------------------------------------------------------------
// Pins. Change these to match your wiring.
// ---------------------------------------------------------------------------

// Adalogger FeatherWing: SD chip select is the Feather pin marked "33".
constexpr uint8_t SD_CS_PIN = 33;

// I2C. On this Feather GPIO 22 does not reach the SDA pin (board fault), so a wire on the
// underside connects the SDA pin to GPIO 15, and I2C runs on GPIO 15 instead. GPIO 22 stays an
// input so it never interferes. On a working Feather: set I2C_SDA_PIN back to SDA (22).
constexpr uint8_t I2C_SDA_PIN = 15;
constexpr uint8_t I2C_SCL_PIN = SCL;  // GPIO 20

// RGB LED module (R, G, B, and "-" to GND).
constexpr uint8_t LED_R_PIN = 27;
constexpr uint8_t LED_G_PIN = 32;
constexpr uint8_t LED_B_PIN = 14;
// Module with a common "-" leg: common cathode (true).
// Module with a common "+" leg (to 3V): common anode (false).
constexpr bool LED_COMMON_CATHODE = true;

// ---------------------------------------------------------------------------
// PCF8523 RTC (datasheet registers)
// ---------------------------------------------------------------------------

constexpr uint8_t RTC_ADDR = 0x68;
constexpr uint8_t REG_CONTROL_1 = 0x00;
constexpr uint8_t REG_CONTROL_3 = 0x02;
constexpr uint8_t REG_SECONDS = 0x03;

struct DateTime {
  uint16_t year;
  uint8_t month, day, hour, minute, second;
  bool oscillatorStopped;  // true: the time is not valid (first start, or battery was empty)
};

static uint8_t bcdToDec(uint8_t v) { return (v >> 4) * 10 + (v & 0x0F); }
static uint8_t decToBcd(uint8_t v) { return ((v / 10) << 4) | (v % 10); }

static bool rtcWrite(uint8_t reg, const uint8_t* data, size_t len) {
  Wire.beginTransmission(RTC_ADDR);
  Wire.write(reg);
  Wire.write(data, len);
  return Wire.endTransmission() == 0;
}

static bool rtcRead(uint8_t reg, uint8_t* data, size_t len) {
  Wire.beginTransmission(RTC_ADDR);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(RTC_ADDR, static_cast<uint8_t>(len)) != len) return false;
  for (size_t i = 0; i < len; i++) data[i] = Wire.read();
  return true;
}

static bool rtcGetTime(DateTime& t) {
  uint8_t r[7];  // seconds, minutes, hours, days, weekdays, months, years
  if (!rtcRead(REG_SECONDS, r, sizeof r)) return false;
  t.oscillatorStopped = r[0] & 0x80;
  t.second = bcdToDec(r[0] & 0x7F);
  t.minute = bcdToDec(r[1] & 0x7F);
  t.hour = bcdToDec(r[2] & 0x3F);
  t.day = bcdToDec(r[3] & 0x3F);
  t.month = bcdToDec(r[5] & 0x1F);
  t.year = 2000 + bcdToDec(r[6]);
  return true;
}

// Sets the clock to the moment this sketch was compiled (__DATE__ / __TIME__).
static bool rtcSetToBuildTime() {
  static const char* const MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
  char mon[4] = {0};
  int day, year, hour, minute, second;
  sscanf(__DATE__, "%3s %d %d", mon, &day, &year);
  sscanf(__TIME__, "%d:%d:%d", &hour, &minute, &second);
  int month = (strstr(MONTHS, mon) - MONTHS) / 3 + 1;

  uint8_t r[7] = {decToBcd(second), decToBcd(minute), decToBcd(hour), decToBcd(day),
                  0,  // weekday: not used
                  decToBcd(month), decToBcd(year - 2000)};
  // Battery switch-over on (the chip's default is off, so the coin cell would never be
  // used), then start the clock (clear STOP) and write the time (also clears the OS flag).
  uint8_t control3 = 0x00;
  uint8_t control1 = 0x00;
  return rtcWrite(REG_CONTROL_3, &control3, 1) && rtcWrite(REG_CONTROL_1, &control1, 1) &&
         rtcWrite(REG_SECONDS, r, sizeof r);
}

static void printTime(const DateTime& t) {
  Serial.printf("%04u-%02u-%02u %02u:%02u:%02u", t.year, t.month, t.day, t.hour, t.minute,
                t.second);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

// Checks the bare SDA/SCL lines before Wire takes them over. Must run before Wire.begin().
// With the internal pull-down on, a line only reads HIGH if an external pull-up holds it up,
// so LOW means: no pull-up, or the line is shorted to GND.
static void checkI2CLines() {
  Serial.println("\n[0] I2C line check (before Wire.begin)");
  pinMode(I2C_SDA_PIN, INPUT_PULLDOWN);
  pinMode(I2C_SCL_PIN, INPUT_PULLDOWN);
  delay(5);
  const bool sdaHigh = digitalRead(I2C_SDA_PIN);
  const bool sclHigh = digitalRead(I2C_SCL_PIN);
  Serial.printf("    SDA (GPIO %u) idle: %s\n", I2C_SDA_PIN, sdaHigh ? "HIGH (ok)" : "LOW (no pull-up or short to GND)");
  Serial.printf("    SCL (GPIO %u) idle: %s\n", I2C_SCL_PIN, sclHigh ? "HIGH (ok)" : "LOW (no pull-up or short to GND)");

  // Bridge test: pull one line low and see whether the other follows.
  if (sdaHigh && sclHigh) {
    pinMode(I2C_SCL_PIN, OUTPUT);
    digitalWrite(I2C_SCL_PIN, LOW);
    delay(2);
    const bool bridged = !digitalRead(I2C_SDA_PIN);
    pinMode(I2C_SCL_PIN, INPUT);
    Serial.printf("    SDA-SCL bridge: %s\n", bridged ? "YES, the two lines are shorted together" : "no");
  }
}

static bool testI2C() {
  Serial.println("\n[1] I2C scan");
  bool rtcFound = false;
  for (uint8_t addr = 1; addr < 127; addr++) {
    Wire.beginTransmission(addr);
    if (Wire.endTransmission() == 0) {
      Serial.printf("    device at 0x%02X%s\n", addr, addr == RTC_ADDR ? " (PCF8523 RTC)" : "");
      if (addr == RTC_ADDR) rtcFound = true;
    }
  }
  if (!rtcFound) {
    Serial.println("    FAIL: no RTC at 0x68. Check the SDA, SCL, 3V and GND solder joints.");
  }
  return rtcFound;
}

static bool testRTC() {
  Serial.println("\n[2] RTC (PCF8523)");
  DateTime t;
  if (!rtcGetTime(t)) {
    Serial.println("    FAIL: could not read the time.");
    return false;
  }
  if (t.oscillatorStopped) {
    Serial.println("    Clock was not set (normal on first start, or no coin cell).");
    Serial.print("    Setting it to the build time... ");
    Serial.println(rtcSetToBuildTime() ? "done" : "FAILED");
  }

  rtcGetTime(t);
  const uint8_t before = t.second;
  delay(2100);
  rtcGetTime(t);
  Serial.print("    time: ");
  printTime(t);
  Serial.println();

  if (t.second == before) {
    Serial.println("    FAIL: the clock is not ticking.");
    return false;
  }
  Serial.println("    OK: clock is ticking. Without a CR1220 coin cell the time is lost on power-off.");
  return true;
}

static bool testSD() {
  Serial.println("\n[3] SD card");
  if (!SD.begin(SD_CS_PIN)) {
    Serial.println("    FAIL: card not mounted. Check:");
    Serial.println("      - card fully inserted");
    Serial.println("      - card formatted as FAT32 (a 64 GB card comes as exFAT: reformat it)");
    Serial.println("      - solder joints on SCK (5), MOSI (19), MISO (21), 33, 3V and GND");
    return false;
  }

  const char* types[] = {"none", "MMC", "SD", "SDHC/SDXC", "unknown"};
  uint8_t type = SD.cardType();
  Serial.printf("    card type: %s, size: %llu MB\n", types[type <= 3 ? type : 4],
                SD.cardSize() / (1024ULL * 1024ULL));

  const char* path = "/solder_test.txt";
  const char* text = "Roomi hardware test";
  File f = SD.open(path, FILE_WRITE);
  if (!f) {
    Serial.println("    FAIL: could not create a file.");
    return false;
  }
  f.print(text);
  f.close();

  f = SD.open(path, FILE_READ);
  String readBack = f ? f.readString() : "";
  f.close();
  SD.remove(path);

  if (readBack != text) {
    Serial.println("    FAIL: the file read back differently (bad MISO/MOSI joint?).");
    return false;
  }
  Serial.println("    OK: wrote, read back and deleted a test file.");
  return true;
}

static void setLed(bool r, bool g, bool b) {
  // Common anode: a LOW pin turns the colour on.
  digitalWrite(LED_R_PIN, r == LED_COMMON_CATHODE ? HIGH : LOW);
  digitalWrite(LED_G_PIN, g == LED_COMMON_CATHODE ? HIGH : LOW);
  digitalWrite(LED_B_PIN, b == LED_COMMON_CATHODE ? HIGH : LOW);
}

// ---------------------------------------------------------------------------

static bool rtcPresent = false;  // loop() only reads the RTC if the scan found it

void setup() {
  Serial.begin(115200);
  delay(1500);  // time to open the serial monitor

  pinMode(LED_R_PIN, OUTPUT);
  pinMode(LED_G_PIN, OUTPUT);
  pinMode(LED_B_PIN, OUTPUT);
  setLed(false, false, false);

  // Powers the onboard NeoPixel and STEMMA QT port; harmless for the header pins.
  pinMode(NEOPIXEL_I2C_POWER, OUTPUT);
  digitalWrite(NEOPIXEL_I2C_POWER, HIGH);

  pinMode(SDA, INPUT);  // GPIO 22: not used, see I2C_SDA_PIN
  delay(10);            // let the pull-up power settle
  checkI2CLines();
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN);

  Serial.println("\n=== Roomi hardware test: Feather ESP32 V2 + Adalogger + RGB LED ===");
  const bool i2c = testI2C();
  const bool rtc = i2c && testRTC();
  const bool sd = testSD();

  Serial.println("\n=== Result ===");
  Serial.printf("  I2C: %s\n  RTC: %s\n  SD:  %s\n", i2c ? "OK" : "FAIL",
                rtc ? "OK" : (i2c ? "FAIL" : "skipped"), sd ? "OK" : "FAIL");
  Serial.println("\n[4] RGB LED: now cycling red, green, blue, white, off (check every colour).");
  rtcPresent = i2c;
}

void loop() {
  struct Step {
    const char* name;
    bool r, g, b;
  };
  static const Step steps[] = {{"red", 1, 0, 0},   {"green", 0, 1, 0}, {"blue", 0, 0, 1},
                               {"white", 1, 1, 1}, {"off", 0, 0, 0}};

  for (const Step& s : steps) {
    Serial.printf("    LED: %s\n", s.name);
    setLed(s.r, s.g, s.b);
    delay(1000);
  }

  DateTime t;
  if (rtcPresent && rtcGetTime(t)) {
    Serial.print("    RTC: ");
    printTime(t);
    Serial.println();
  }
}
