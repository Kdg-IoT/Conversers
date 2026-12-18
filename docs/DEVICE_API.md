# Device API

The contract between the ESP32 and the server. Everything the firmware needs to record, link
and upload, with curl examples so you can test without the server team.

- **Base URL:** `http://localhost:3000` in development, the Vercel URL in production.
- **Auth:** every call sends `Authorization: Bearer <device_token>`.
- **Format:** JSON in and out (except the audio upload itself). Responses are kept small.
- **Errors:** always `{ "error": "<code>" }` with the status code below. Check the code, not
  only the status: some statuses are used for more than one error.

```sh
# Used in every example below
BASE=http://localhost:3000
TOKEN=rdt_...   # the device token
```

## 1. Device token

Each device has its own token, created once by the server team:

```sh
# in server/
npm run device:create -- --school <school-id> --name "Device 1"
```

The token (`rdt_` + 43 characters) is printed **only once**. The server stores only its hash,
so a lost token can't be recovered: create a new device instead. Flash the token into the
firmware (NVS or a config file on the SD card) and never log it.

## 2. Endpoints

| Method | Path | Body | Success |
|---|---|---|---|
| GET | `/api/device/status` | – | `200 { linked, user_name? }` |
| POST | `/api/device/link-code` | – | `201 { code, link_url, expires_at }` |
| POST | `/api/device/uploads` | `{ recorded_at, duration_s, content_type }` | `201 { recording_id, upload_url, expires_at }` |
| PUT | `upload_url` | the WAV bytes | `200` |
| POST | `/api/device/uploads/{id}/complete` | `{ size_bytes }` | `200 { status }` |

### GET /api/device/status

Is the device linked to a user? Call this at startup and after linking.

```sh
curl -s -H "Authorization: Bearer $TOKEN" $BASE/api/device/status
# {"linked":false}
# {"linked":true,"user_name":"Student A1"}
```

### POST /api/device/link-code

Only for an **unlinked** device. Returns a one-time code that is valid for **15 minutes**.
Asking for a new code makes older unused codes stop working.

```sh
curl -s -X POST -H "Authorization: Bearer $TOKEN" $BASE/api/device/link-code
# {"code":"N5NAQ79F","link_url":"http://localhost:3000/link/N5NAQ79F","expires_at":"2026-12-17T09:42:30.557Z"}
```

Show `link_url` as a QR code on the device's Wi-Fi setup page (see §3).

### POST /api/device/uploads

Creates a recording for the device's linked user and returns a URL to upload the file to.

| Field | Type | Rules |
|---|---|---|
| `recorded_at` | string | ISO 8601 with time zone, e.g. `2026-12-17T10:00:00Z` |
| `duration_s` | integer | 1 to 900 (15 min). Longer → `413 too_large` |
| `content_type` | string | `audio/wav` (or `audio/x-wav`) |

```sh
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"recorded_at":"2026-12-17T10:00:00Z","duration_s":14,"content_type":"audio/wav"}' \
  $BASE/api/device/uploads
# {"recording_id":"15ac0176-…","upload_url":"https://….supabase.co/storage/v1/object/upload/sign/recordings/…?token=…","expires_at":"2026-12-17T11:27:48.809Z"}
```

The `upload_url` is valid for **2 hours**. Store `recording_id` next to the file on the SD card
so you can finish the upload after a reboot.

### PUT upload_url

Upload the raw WAV file (not multipart). **No** `Authorization` header: the token is already
in the URL.

```sh
curl -s -X PUT -H "Content-Type: audio/wav" --data-binary @recording.wav "$UPLOAD_URL"
```

- `200`: uploaded.
- `400` with `"error":"Duplicate"` in the body: the file is already there (e.g. the first PUT
  succeeded but the response got lost); go to *complete*.
- Max **30 MiB** per file. On the ESP, stream the file from the SD card in chunks; don't load
  it into RAM.

### POST /api/device/uploads/{id}/complete

Tells the server the upload is done. The server checks that the file is there and that its size
matches `size_bytes` (the full file size, including the WAV header).

```sh
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"size_bytes":436366}' $BASE/api/device/uploads/$RECORDING_ID/complete
# {"status":"uploaded"}
```

Safe to repeat: if the recording was already completed, you get its current status
(`uploaded`, `processing`, `done` or `failed`). After a `200`, the device may delete the file
from the SD card.

## 3. Linking a device to a user

1. At startup the device calls `GET /status`. If `linked` is `false`, it calls
   `POST /link-code`.
2. The device shows `link_url` as a QR code on its own Wi-Fi setup page (the ESP has no
   screen).
3. The user scans the QR code with their phone, logs in if needed, and taps **Link device**.
4. The device polls `GET /status` (e.g. every 5 s) until `linked` is `true`, or asks for a new
   code once `expires_at` has passed.

A device that is already linked gets `409 already_linked` from `/link-code`. Moving a device to
another user is done by an admin (admin panel, coming later).

## 4. Recording and upload flow

```
button press → wake → record WAV to SD
            → POST /uploads           → recording_id, upload_url
            → PUT upload_url          (WAV bytes)
            → POST /uploads/{id}/complete
            → delete file from SD → deep sleep
```

If there is no Wi-Fi, keep the file and try again later. If the `upload_url` has expired
(2 h), call `POST /uploads` again. That creates a new recording; the old one stays in
`pending_upload` until the server's retry job removes it (3 h after it was created).

After *complete*, the server transcribes the recording on its own; the device does not wait for
that and can go back to sleep.

## 5. Errors

| Status | `error` | Meaning | What the device does |
|---|---|---|---|
| 400 | `invalid_body` | JSON missing or a field is wrong | Fix the firmware; don't retry |
| 401 | `unauthorized` | Token missing or unknown | Stop; the device needs a new token |
| 404 | `not_found` | Unknown recording, or created by another device | Drop it, start again with `POST /uploads` |
| 409 | `not_linked` | Device isn't linked to a user yet | Start linking (§3); keep the file |
| 409 | `already_linked` | `/link-code` on a linked device | Nothing to do |
| 413 | `too_large` | `duration_s` over 900 | Don't upload this file |
| 422 | `not_uploaded` | *complete* called, but the file isn't in storage | PUT the file, then *complete* again |
| 422 | `size_mismatch` | Stored file size ≠ `size_bytes`; the stored file was removed | PUT the file again (same URL), then *complete* |
| 500 | `server_error` | Something broke on the server | Retry later with backoff |

## 6. Audio format

16 kHz, 16-bit, mono PCM WAV (about 32 KB per second, 9.6 MB per 5 minutes). The server
transcribes Dutch, French and English and detects the language itself.

## 7. Testing without the ESP

`server/scripts/fake-device.ts` does exactly what the firmware does: status → link (if
needed) → upload → PUT → complete.

```sh
# in server/, with the dev server running (npm run dev)
DEVICE_TOKEN=rdt_... npm run device:fake
DEVICE_TOKEN=rdt_... npm run device:fake -- --file tests/fixtures/sample-en.wav
DEVICE_TOKEN=rdt_... npm run device:fake -- --base-url https://<app>.vercel.app
```

If the device isn't linked yet, the script prints the link URL and waits until you've linked it
in the browser. `DEVICE_TOKEN` can also go in `server/.env.local`.
