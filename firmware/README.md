# Firmware

ESP32-firmware (Adafruit ESP32 Feather V2) voor de Roomi Smart Notetaker: neemt gesproken
reflecties en peerreviews op naar een SD-kaart en uploadt ze naar de server.

Nog geen code. Het toestel communiceert met de server via de device-API; dat contract wordt
beschreven in `docs/DEVICE_API.md` (milestone 3).

## Hardware

| Onderdeel | Gebruik |
|---|---|
| Adafruit ESP32 Feather V2 (zonder headers) | Microcontroller (dual core, wifi, LiPo-lader, 2 MB PSRAM, onboard NeoPixel) |
| Whadda WPSE309 microfoon-geluidssensor | **Tijdelijk**, enkel om te testen (zie hieronder) |
| MAX9814 microfoonversterker (AGC) | Opnamemicrofoon, **besteld, nog niet binnen** |
| Micro SD-kaart breakout board | Opslag van opnames |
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
- **SD-breakout:** controleren of het bordje op 3,3 V werkt; op batterij heeft de Feather geen 5 V.
- **Opnameknop:** aansluiten op een RTC-GPIO, zodat de knop de ESP32 uit deep sleep kan wekken.
- **Nog te voorzien:** LiPo-batterij (JST-PH 2-pin, polariteit controleren), behuizing, draad.
