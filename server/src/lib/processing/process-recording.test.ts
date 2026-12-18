import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AiConfigError,
  TranscriptionError,
  type TranscriptionProvider,
} from "@/lib/transcription";
import { processRecording } from "./process-recording";
import type { ClaimedRecording, NewTranscript, ProcessingStore } from "./store";

const recording: ClaimedRecording = {
  id: "11111111-1111-4111-8111-111111111111",
  schoolId: "a0000000-0000-4000-8000-000000000001",
  userId: "22222222-2222-4222-8222-222222222222",
  storagePath: "a0000000-0000-4000-8000-000000000001/11111111-1111-4111-8111-111111111111.wav",
  contentType: "audio/wav",
};

/** In-memory store that records what the pipeline did. */
function fakeStore(
  options: { claimable?: boolean; deleteWorks?: boolean; transcriptSaved?: boolean } = {},
) {
  const { claimable = true, deleteWorks = true, transcriptSaved = false } = options;
  const log = {
    transcripts: [] as NewTranscript[],
    deleted: [] as string[],
    done: [] as { id: string; detectedLanguage?: string | null; audioDeleted: boolean }[],
    failed: [] as { id: string; error: string }[],
  };
  const store: ProcessingStore = {
    claim: vi.fn(async () => (claimable ? recording : null)),
    hasTranscript: vi.fn(async () => transcriptSaved),
    getUserLanguage: vi.fn(async () => "fr"),
    downloadAudio: vi.fn(async () => new ArrayBuffer(8)),
    saveTranscript: vi.fn(async (t) => {
      log.transcripts.push(t);
    }),
    deleteAudio: vi.fn(async (path) => {
      if (deleteWorks) log.deleted.push(path);
      return deleteWorks;
    }),
    markDone: vi.fn(async (id, result) => {
      log.done.push({ id, ...result });
    }),
    markFailed: vi.fn(async (id, error) => {
      log.failed.push({ id, error });
    }),
  };
  return { store, log };
}

function fakeProvider(transcribe: TranscriptionProvider["transcribe"]): TranscriptionProvider {
  return { name: "kdg", transcribe: vi.fn(transcribe) };
}

const goodProvider = () =>
  fakeProvider(async () => ({
    text: "Ik heb vandaag veel geleerd.",
    language: "nl",
    segments: [{ start: 0, end: 2, text: "Ik heb vandaag veel geleerd." }],
    model: "whisper-1",
  }));

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("processRecording", () => {
  it("transcribes, saves the transcript, deletes the audio and marks the recording done", async () => {
    const { store, log } = fakeStore();
    const provider = goodProvider();

    const result = await processRecording(recording.id, store, async () => provider);

    expect(result).toEqual({ status: "done" });
    expect(store.getUserLanguage).toHaveBeenCalledWith(recording.userId);
    expect(provider.transcribe).toHaveBeenCalledWith({
      audio: expect.any(ArrayBuffer),
      contentType: "audio/wav",
      languageHint: "fr", // the user's language: KDG AI can't detect it
    });
    expect(log.transcripts).toEqual([
      {
        recordingId: recording.id,
        schoolId: recording.schoolId,
        text: "Ik heb vandaag veel geleerd.",
        segments: [{ start: 0, end: 2, text: "Ik heb vandaag veel geleerd." }],
        provider: "kdg",
        model: "whisper-1",
      },
    ]);
    expect(log.deleted).toEqual([recording.storagePath]);
    expect(log.done).toEqual([{ id: recording.id, detectedLanguage: "nl", audioDeleted: true }]);
    expect(log.failed).toEqual([]);
  });

  it("stores the user's language when the provider reports none", async () => {
    const { store, log } = fakeStore();
    const provider = fakeProvider(async () => ({ text: "Bonjour", model: "whisper-turbo" }));
    await processRecording(recording.id, store, async () => provider);
    expect(log.done[0].detectedLanguage).toBe("fr");
  });

  it("saves the transcript before it deletes the audio", async () => {
    const { store } = fakeStore();
    await processRecording(recording.id, store, async () => goodProvider());
    const saved = vi.mocked(store.saveTranscript).mock.invocationCallOrder[0];
    const deleted = vi.mocked(store.deleteAudio).mock.invocationCallOrder[0];
    expect(saved).toBeLessThan(deleted);
  });

  it("still finishes when deleting the audio fails (the cron deletes it later)", async () => {
    const { store, log } = fakeStore({ deleteWorks: false });
    expect(await processRecording(recording.id, store, async () => goodProvider())).toEqual({
      status: "done",
    });
    expect(log.done[0].audioDeleted).toBe(false);
  });

  it("marks the recording failed and keeps the audio when transcription fails", async () => {
    const { store, log } = fakeStore();
    const provider = fakeProvider(async () => {
      throw new TranscriptionError("Transcription service answered 500");
    });

    const result = await processRecording(recording.id, store, async () => provider);

    expect(result).toEqual({ status: "failed", error: "Transcription service answered 500" });
    expect(log.failed).toEqual([{ id: recording.id, error: "Transcription service answered 500" }]);
    expect(log.transcripts).toEqual([]);
    expect(log.deleted).toEqual([]);
    expect(log.done).toEqual([]);
  });

  it("finishes without transcribing again when an earlier run already saved the transcript", async () => {
    // E.g. the previous run deleted the audio, then the database failed while marking it done.
    const { store, log } = fakeStore({ transcriptSaved: true });
    const provider = goodProvider();

    const result = await processRecording(recording.id, store, async () => provider);

    expect(result).toEqual({ status: "done" });
    expect(provider.transcribe).not.toHaveBeenCalled();
    expect(store.downloadAudio).not.toHaveBeenCalled();
    expect(log.deleted).toEqual([recording.storagePath]);
    expect(log.done).toEqual([{ id: recording.id, audioDeleted: true }]);
  });

  it("skips a recording it cannot claim", async () => {
    const { store } = fakeStore({ claimable: false });
    const provider = goodProvider();
    expect(await processRecording(recording.id, store, async () => provider)).toEqual({
      status: "skipped",
    });
    expect(provider.transcribe).not.toHaveBeenCalled();
  });

  it("does not claim (so uses no attempt) when the provider is not configured", async () => {
    const { store } = fakeStore();
    const result = await processRecording(recording.id, store, async () => {
      throw new AiConfigError("No endpoint for kdg: set KDG_AI_BASE_URL in the server environment");
    });
    expect(result).toEqual({
      status: "not_configured",
      error: "No endpoint for kdg: set KDG_AI_BASE_URL in the server environment",
    });
    expect(store.claim).not.toHaveBeenCalled();
  });

  it("never logs the transcript text", async () => {
    const { store } = fakeStore();
    vi.spyOn(store, "markDone").mockRejectedValueOnce(new Error("database down"));
    await processRecording(recording.id, store, async () => goodProvider());
    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("database down");
    expect(logged).not.toContain("geleerd");
  });
});
