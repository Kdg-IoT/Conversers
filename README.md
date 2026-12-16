# GROEP 4 - CONVERSERS

| Name              | GitHub name       |
| ----------------- | ----------------- |
| Michael Kaethoven | michael.kaethoven |
|                   |                   |
|                   |                   |
|                   |                   |
|                   |                   |

## Roomi Smart Notetaker

KDG Graduaat IoT, integratieproject 2026/2027 (group Conversers), for School of Work.

An ESP32 device records spoken reflections and peer reviews. The server takes the uploaded
audio, turns it into a transcript and makes it available to the Roomi app via webhooks.
It also has a website to view recordings and transcripts.

## Repository structure

```
docs/       project documentation and decisions
server/     backend + website (Next.js, Supabase)
firmware/   ESP32 firmware
README.md
```

- Server setup and commands: [server/README.md](server/README.md)
- Decisions on open spec points: [docs/DECISIONS.md](docs/DECISIONS.md)
