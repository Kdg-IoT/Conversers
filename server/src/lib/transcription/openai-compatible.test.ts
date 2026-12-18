import { describe, expect, it, vi } from "vitest";
import { OpenAICompatibleProvider, type OpenAICompatibleConfig } from "./openai-compatible";
import { TranscriptionError } from "./types";

const audio = new Uint8Array([82, 73, 70, 70]).buffer; // "RIFF"

function provider(fetchFn: typeof fetch, overrides: Partial<OpenAICompatibleConfig> = {}) {
  return new OpenAICompatibleProvider({
    name: "kdg",
    baseUrl: "https://ai.example.com/v1/",
    model: "whisper-1",
    apiKey: "secret-key",
    responseFormat: "verbose_json",
    timeoutMs: 5_000,
    fetch: fetchFn,
    ...overrides,
  });
}

function answer(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(async () =>
    typeof body === "string"
      ? new Response(body, { status })
      : Response.json(body, { status }),
  );
}

describe("OpenAICompatibleProvider", () => {
  it("sends the audio, model and key to <base>/audio/transcriptions", async () => {
    const fetchFn = answer({ text: "Hallo" });
    await provider(fetchFn).transcribe({ audio, contentType: "audio/wav" });

    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://ai.example.com/v1/audio/transcriptions");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ Authorization: "Bearer secret-key" });

    const form = init?.body as FormData;
    expect(form.get("model")).toBe("whisper-1");
    expect(form.get("response_format")).toBe("verbose_json");
    expect(form.get("language")).toBeNull(); // detected by the provider
    const file = form.get("file") as File;
    expect(file.type).toBe("audio/wav");
    expect(file.size).toBe(4);
  });

  it("passes a language hint when given", async () => {
    const fetchFn = answer({ text: "Bonjour" });
    await provider(fetchFn).transcribe({ audio, contentType: "audio/wav", languageHint: "fr" });
    expect((fetchFn.mock.calls[0][1]?.body as FormData).get("language")).toBe("fr");
  });

  it("sends no Authorization header without a key", async () => {
    const fetchFn = answer({ text: "Hallo" });
    await provider(fetchFn, { apiKey: undefined }).transcribe({ audio, contentType: "audio/wav" });
    expect(fetchFn.mock.calls[0][1]?.headers).toEqual({});
  });

  it("returns text, segments, language code and model", async () => {
    const result = await provider(
      answer({
        text: "  Hallo allemaal.  ",
        language: "dutch",
        duration: 2.5,
        segments: [{ id: 0, start: 0, end: 2.5, text: " Hallo allemaal.", tokens: [1, 2] }],
      }),
    ).transcribe({ audio, contentType: "audio/wav" });

    expect(result).toEqual({
      text: "Hallo allemaal.",
      language: "nl",
      segments: [{ start: 0, end: 2.5, text: "Hallo allemaal." }],
      model: "whisper-1",
    });
  });

  it("accepts the plain json format (text only)", async () => {
    const result = await provider(answer({ text: "Hello" }), { responseFormat: "json" }).transcribe(
      { audio, contentType: "audio/wav" },
    );
    expect(result).toEqual({ text: "Hello", segments: undefined, language: undefined, model: "whisper-1" });
  });

  it("throws a TranscriptionError with only the status on an HTTP error", async () => {
    // The service's explanation goes to the server log, not into recordings.error.
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const call = provider(answer("model not found", 404)).transcribe({ audio, contentType: "audio/wav" });
    await expect(call).rejects.toThrow(TranscriptionError);
    await expect(call).rejects.toThrow(/^Transcription service answered 404$/);
    expect(log).toHaveBeenCalledWith("Transcription service answered 404: model not found");
    log.mockRestore();
  });

  it("throws on an answer without text", async () => {
    await expect(
      provider(answer({ result: "?" })).transcribe({ audio, contentType: "audio/wav" }),
    ).rejects.toThrow("unexpected format");
  });

  it("throws on a network error", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(
      provider(fetchFn).transcribe({ audio, contentType: "audio/wav" }),
    ).rejects.toThrow("Transcription request failed: fetch failed");
  });
});
