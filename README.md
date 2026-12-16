# GROEP 4 - CONVERSERS

| Naam              | GitHub-naam        |
| ----------------- | ------------------ |
| Michael Kaethoven | michael.kaethoven  |
| Hamza Benhaddou   |   Hamza30-iot      |
| Daan Cornelissens |daancornelissens-sys|
| Semih Kalayci     |semihkalayci40      |
|                   |                    |

## Roomi Smart Notetaker

KdG Graduaat IoT, integratieproject 2026/2027 (groep Conversers), voor School of Work.

Een ESP32-toestel neemt gesproken reflecties en peerreviews op. De server ontvangt de audio,
zet die om naar een transcript en stelt dat via webhooks beschikbaar in de Roomi-app.
Daarnaast is er een website om opnames en transcripten te bekijken.

## Structuur van de repository

```
docs/       projectdocumentatie en beslissingen
server/     backend + website (Next.js, Supabase)
firmware/   ESP32-firmware
README.md
```

- Installatie en commando's van de server: [server/README.md](server/README.md)
- Beslissingen over open punten uit de spec: [docs/DECISIONS.md](docs/DECISIONS.md)
