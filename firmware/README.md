# Firmware

ESP32-firmware (Adafruit ESP32 Feather V2) voor de Roomi Smart Notetaker: neemt gesproken
reflecties en peerreviews op naar een SD-kaart en uploadt ze naar de server.

Het toestel communiceert met de server via de device-API; dat contract wordt beschreven in
`docs/DEVICE_API.md` (milestone 3).

## Projecten

Twee PlatformIO-projecten. Open de map van een project in VS Code (of zet hem in je workspace),
dan stelt PlatformIO IntelliSense zelf in.

| Map | Inhoud |
|---|---|
| `notetaker/` | De firmware zelf. Nu een basis: statusled (`changeColor`), klok (RTC), schrijven naar SD (`writeData`). Wat nog moet komen staat in `loop()`. |
| `tests/` | Testsketches, één per environment: `hardware_test` (I2C, RTC, SD, led), `i2c_debug`, `sda_toggle`, `i2c_scan_gpio15`. |

Uploaden: `pio run -t upload` in `notetaker/`, of `pio run -e <environment> -t upload` in `tests/`.

## Hardware

| Onderdeel | Gebruik |
|---|---|
| Adafruit ESP32 Feather V2 (zonder headers) | Microcontroller (dual core, wifi, LiPo-lader, 2 MB PSRAM, onboard NeoPixel) |
| Whadda WPSE309 microfoon-geluidssensor | **Tijdelijk**, enkel om te testen (zie hieronder) |
| MAX9814 microfoonversterker (AGC) | Opnamemicrofoon, **besteld, nog niet binnen** |
| Adafruit Adalogger FeatherWing | Klok (PCF8523 RTC) en micro SD-slot, gestapeld op de Feather |
| CR1220 knoopcel | Houdt de klok bij als de stroom af is |
| Micro SD-kaart breakout board | Niet gebruikt: de Adalogger heeft een SD-slot |
| Kingston micro SD 64 GB (klasse 10) | Opslagmedium |
| RGB SMD led-module (2 st.) | Statusweergave (opnemen, uploaden, fout) |
| Tactiele schakelaar 6x6x9,5 mm | Drukknop |
| Enkelpolige drukknop rood, (ON)-OFF | Drukknop (moment) |
| Schuifschakelaar SPDT ON-ON | Schakelaar |

### Aandachtspunten

- **Microfoon:** de WPSE309 is een geluidsdetector (LM393-comparator, nauwelijks versterking),
  niet geschikt om spraak op te nemen voor transcriptie. Gebruik hem alleen om bedrading of
  geluidsdetectie te testen. De opnameketen wordt gebouwd voor de MAX9814 (analoog, via de ADC
  van de ESP32 op 16 kHz).
- **SD-kaart:** een kaart van 64 GB is SDXC en komt geformatteerd als exFAT. De Arduino-ESP32
  SD-bibliotheek verwacht FAT32, dus herformatteren naar FAT32.
- **I2C op onze Feather:** GPIO 22 is niet verbonden met de SDA-pin (fout op het bord). Een
  draadje aan de onderkant verbindt de SDA-pin met GPIO 15, en de firmware gebruikt GPIO 15 als
  SDA (`I2C_DATA_PIN` in `notetaker/src/main.cpp`). Op een andere Feather: zet dat terug op 22.
- **Pinnen in gebruik:** led R/G/B op 27/32/14, SD chip select op 33, I2C op 15 (SDA) en 20 (SCL).
- **Opnameknop:** aansluiten op een RTC-GPIO, zodat de knop de ESP32 uit deep sleep kan wekken.
- **Nog te voorzien:** LiPo-batterij (JST-PH 2-pin, polariteit controleren), behuizing, draad.
