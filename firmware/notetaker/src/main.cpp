// Roomi Smart Notetaker
//
// Hardware: Adafruit ESP32 Feather V2
//           + Adalogger FeatherWing (PCF8523 clock + micro SD card)
//           + RGB LED
//
// What it does now: on start-up it reads the clock, writes a line to the SD card and shows
// green on the LED (or magenta if something failed). The rest is listed in loop().

#include <Arduino.h>
#include <SD.h>
#include <Wire.h>

// =============================================================================================
// Pins
// =============================================================================================

const int LED_RED_PIN = 27;
const int LED_GREEN_PIN = 32;
const int LED_BLUE_PIN = 14;

const int SD_CARD_PIN = 33;  // chip select of the SD card on the Adalogger

// The clock talks over I2C. On our Feather, GPIO 22 is not connected to the SDA pin, so a wire
// connects the SDA pin to GPIO 15. On a Feather without that fault, use 22 here.
const int I2C_DATA_PIN = 15;
const int I2C_CLOCK_PIN = 20;

// =============================================================================================
// LED
// =============================================================================================

// Change to false if the LED module has a common "+" leg instead of a common "-" leg.
const bool LED_COMMON_MINUS = true;

struct Color {
  int red, green, blue;  // 0 (off) to 255 (full)
};

const Color OFF = {0, 0, 0};
const Color STARTING = {40, 40, 40};  // dim white
const Color READY = {0, 60, 0};       // green
const Color RECORDING = {255, 0, 0};  // red
const Color UPLOADING = {0, 0, 255};  // blue
const Color ERROR = {255, 0, 255};    // magenta

void changeColor(int red, int green, int blue) {
  if (!LED_COMMON_MINUS) {
    // With a common "+" the LED lights up when the pin is low, so everything is reversed.
    red = 255 - red;
    green = 255 - green;
    blue = 255 - blue;
  }
  analogWrite(LED_RED_PIN, red);
  analogWrite(LED_GREEN_PIN, green);
  analogWrite(LED_BLUE_PIN, blue);
}

void changeColor(Color color) { changeColor(color.red, color.green, color.blue); }

// =============================================================================================
// Clock (PCF8523)
// =============================================================================================

struct Time {
  int year, month, day, hour, minute, second;
};

const int CLOCK_ADDRESS = 0x68;  // I2C address of the PCF8523

// Registers of the PCF8523 (see its datasheet).
const int REGISTER_CONTROL_1 = 0x00;
const int REGISTER_CONTROL_3 = 0x02;
const int REGISTER_SECONDS = 0x03;  // followed by minutes, hours, day, weekday, month, year

// The clock stores numbers as BCD: 42 is stored as 0x42.
int fromBcd(byte value) { return (value >> 4) * 10 + (value & 0x0F); }
byte toBcd(int value) { return ((value / 10) << 4) | (value % 10); }

bool writeClockRegisters(int firstRegister, const byte* values, int count) {
  Wire.beginTransmission(CLOCK_ADDRESS);
  Wire.write(firstRegister);
  Wire.write(values, count);
  return Wire.endTransmission() == 0;
}

bool readClockRegisters(int firstRegister, byte* values, int count) {
  Wire.beginTransmission(CLOCK_ADDRESS);
  Wire.write(firstRegister);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(CLOCK_ADDRESS, count) != count) return false;
  for (int i = 0; i < count; i++) values[i] = Wire.read();
  return true;
}

// Returns false if the clock does not answer, or if its time is not valid (it was never set,
// or it lost power without a coin cell).
bool readTime(Time& time) {
  byte values[7];
  if (!readClockRegisters(REGISTER_SECONDS, values, 7)) return false;

  bool clockWasStopped = values[0] & 0x80;
  time.second = fromBcd(values[0] & 0x7F);
  time.minute = fromBcd(values[1] & 0x7F);
  time.hour = fromBcd(values[2] & 0x3F);
  time.day = fromBcd(values[3] & 0x3F);
  // values[4] is the weekday: not used
  time.month = fromBcd(values[5] & 0x1F);
  time.year = 2000 + fromBcd(values[6]);
  return !clockWasStopped;
}

bool setTime(Time time) {
  byte values[7] = {
      toBcd(time.second), toBcd(time.minute), toBcd(time.hour), toBcd(time.day),
      0,  // weekday: not used
      toBcd(time.month),  toBcd(time.year - 2000),
  };
  byte startClock = 0x00;  // clock running, 24-hour mode
  return writeClockRegisters(REGISTER_CONTROL_1, &startClock, 1) &&
         writeClockRegisters(REGISTER_SECONDS, values, 7);
}

// The moment this program was compiled, in the local time of the computer that built it.
Time compileTime() {
  const char* months = "JanFebMarAprMayJunJulAugSepOctNovDec";
  char month[4];
  Time time;
  sscanf(__DATE__, "%3s %d %d", month, &time.day, &time.year);  // "Dec 18 2026"
  sscanf(__TIME__, "%d:%d:%d", &time.hour, &time.minute, &time.second);  // "14:03:00"
  time.month = (strstr(months, month) - months) / 3 + 1;
  return time;
}

bool startClock() {
  // Use the coin cell when the power is off. The chip has this switched off by default.
  byte useCoinCell = 0x00;
  if (!writeClockRegisters(REGISTER_CONTROL_3, &useCoinCell, 1)) return false;

  Time time;
  if (!readTime(time)) {
    Serial.println("Clock was not set: setting it to the compile time.");
    return setTime(compileTime());
  }
  return true;
}

// Writes the time as "2026-12-18T14:03:00" (the format the server expects for recorded_at).
void formatTime(Time time, char* text, int textSize) {
  snprintf(text, textSize, "%04d-%02d-%02dT%02d:%02d:%02d", time.year, time.month, time.day,
           time.hour, time.minute, time.second);
}

// =============================================================================================
// SD card
// =============================================================================================

bool startSdCard() { return SD.begin(SD_CARD_PIN) && SD.cardType() != CARD_NONE; }

// Adds data to the end of a file on the SD card. The file is created if it does not exist.
// Paths start with "/", for example "/roomi.log".
bool writeData(const char* path, const byte* data, int size) {
  File file = SD.open(path, FILE_APPEND);
  if (!file) return false;
  int written = file.write(data, size);
  file.close();
  return written == size;
}

bool writeData(const char* path, const char* text) {
  return writeData(path, (const byte*)text, strlen(text));
}

// =============================================================================================
// Start-up and main loop
// =============================================================================================

void setup() {
  Serial.begin(115200);

  pinMode(LED_RED_PIN, OUTPUT);
  pinMode(LED_GREEN_PIN, OUTPUT);
  pinMode(LED_BLUE_PIN, OUTPUT);
  changeColor(STARTING);

  // Switch on the power for the I2C pull-up resistors (and the onboard NeoPixel).
  pinMode(NEOPIXEL_I2C_POWER, OUTPUT);
  digitalWrite(NEOPIXEL_I2C_POWER, HIGH);
  pinMode(22, INPUT);  // GPIO 22 is not used (see I2C_DATA_PIN), keep it out of the way
  delay(10);
  Wire.begin(I2C_DATA_PIN, I2C_CLOCK_PIN);

  bool clockOk = startClock();
  bool sdCardOk = startSdCard();

  char now[20] = "unknown-time";
  Time time;
  if (clockOk && readTime(time)) formatTime(time, now, sizeof(now));

  Serial.printf("Roomi notetaker started at %s\n", now);
  Serial.printf("Clock: %s, SD card: %s\n", clockOk ? "ok" : "FAILED", sdCardOk ? "ok" : "FAILED");

  if (sdCardOk) {
    char line[40];
    snprintf(line, sizeof(line), "%s started\n", now);
    sdCardOk = writeData("/roomi.log", line);
  }

  if (clockOk && sdCardOk) {
    changeColor(READY);
  } else {
    changeColor(ERROR);
  }
}

void loop() {
  // Still to build, in this order:
  //   1. Record button that wakes the ESP32 from deep sleep.
  //   2. Recording: microphone (MAX9814) -> 16 kHz WAV file on the SD card, LED RECORDING.
  //   3. Upload over Wi-Fi through the device API (docs/DEVICE_API.md), LED UPLOADING,
  //      then back to deep sleep.
  //   4. Time zone: the clock holds local time of the build computer. Decide whether it runs
  //      on UTC, or whether the device sends the offset along with recorded_at.
  delay(1000);
}
