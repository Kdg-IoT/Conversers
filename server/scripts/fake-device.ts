/**
 * Simulates the ESP32 against the device API (docs/DEVICE_API.md):
 *   1. GET status. If the device isn't linked yet: request a link code, print
 *      the link URL and wait until someone links it in the browser.
 *   2. Request an upload URL for the WAV file.
 *   3. PUT the file to the signed upload URL.
 *   4. Mark the upload complete.
 *
 *   npm run device:fake
 *   npm run device:fake -- --file tests/fixtures/sample-en.wav --base-url https://<app>.vercel.app
 *
 * Token: DEVICE_TOKEN env var (e.g. in .env.local) or --token. Create one
 * with npm run device:create.
 */
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    file: { type: "string", default: "tests/fixtures/sample-nl.wav" },
    "base-url": { type: "string", default: "http://localhost:3000" },
    token: { type: "string" },
    "no-wait": { type: "boolean", default: false },
  },
});

const token = values.token ?? process.env.DEVICE_TOKEN;
if (!token) {
  console.error("No device token. Set DEVICE_TOKEN or pass --token (npm run device:create makes one).");
  process.exit(1);
}
const baseUrl = values["base-url"].replace(/\/$/, "");

type Json = Record<string, unknown>;

/** fetch, but exits with one clear line when the server isn't reachable. */
async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    console.error(`\nCan't reach ${new URL(url).origin}. Is the server running? (npm run dev)`);
    process.exit(1);
  }
}

async function call(method: string, path: string, body?: Json): Promise<Json> {
  const res = await request(baseUrl + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  console.log(`  ${method} ${path} → ${res.status} ${text}`);
  if (!res.ok) process.exit(1);
  return JSON.parse(text) as Json;
}

/** Reads the fmt and data chunks of a PCM WAV file. */
function parseWav(bytes: Buffer) {
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Not a RIFF/WAVE file");
  }
  let offset = 12;
  let format: { channels: number; sampleRate: number; byteRate: number; bits: number } | null = null;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const data = offset + 8;
    if (id === "fmt ") {
      format = {
        channels: bytes.readUInt16LE(data + 2),
        sampleRate: bytes.readUInt32LE(data + 4),
        byteRate: bytes.readUInt32LE(data + 8),
        bits: bytes.readUInt16LE(data + 14),
      };
    } else if (id === "data") {
      if (!format) throw new Error("WAV data chunk before fmt chunk");
      return { ...format, dataBytes: size };
    }
    offset = data + size + (size % 2); // chunks are word-aligned
  }
  throw new Error("WAV file has no data chunk");
}

async function waitUntilLinked() {
  const link = await call("POST", "/api/device/link-code");
  console.log(`\n  Open this link while logged in to link the device:\n\n    ${link.link_url}\n`);
  if (values["no-wait"]) process.exit(0);

  const deadline = Date.parse(String(link.expires_at));
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3000));
    const res = await request(`${baseUrl}/api/device/status`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const status = (await res.json()) as Json;
    if (status.linked) {
      console.log(`  Linked to ${status.user_name}`);
      return;
    }
  }
  console.error("  Link code expired. Run the script again.");
  process.exit(1);
}

let file: Buffer;
try {
  file = await readFile(values.file);
} catch {
  console.error(`Can't read ${values.file}. Add a 16 kHz 16-bit mono WAV there, or pass --file.`);
  process.exit(1);
}
const wav = parseWav(file);
const durationS = Math.max(1, Math.round(wav.dataBytes / wav.byteRate));
console.log(
  `${values.file}: ${wav.sampleRate} Hz, ${wav.bits}-bit, ${wav.channels} ch, ${durationS} s, ${file.length} bytes`,
);
if (wav.sampleRate !== 16000 || wav.bits !== 16 || wav.channels !== 1) {
  console.warn("  Warning: the device records 16 kHz 16-bit mono; this file differs.");
}

console.log("\n1. Status");
const status = await call("GET", "/api/device/status");
if (!status.linked) await waitUntilLinked();

console.log("\n2. Request upload");
const upload = await call("POST", "/api/device/uploads", {
  recorded_at: new Date().toISOString(),
  duration_s: durationS,
  content_type: "audio/wav",
});

console.log("\n3. Upload file");
const put = await request(String(upload.upload_url), {
  method: "PUT",
  headers: { "Content-Type": "audio/wav" },
  body: new Uint8Array(file),
});
console.log(`  PUT <upload_url> → ${put.status}`);
if (!put.ok) {
  console.error(`  ${await put.text()}`);
  process.exit(1);
}

console.log("\n4. Complete");
await call("POST", `/api/device/uploads/${upload.recording_id}/complete`, {
  size_bytes: file.length,
});

console.log(`\n✓ Recording ${upload.recording_id} uploaded`);
