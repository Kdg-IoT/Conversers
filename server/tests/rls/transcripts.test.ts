import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCHOOL_A, SCHOOL_B, type SeedUsername } from "../fixtures/seed-data";
import { anon, as, service, userId } from "./clients";
import { expectNoRows, expectRefused, sorted } from "./expect";

// Same set-up as recordings.test.ts: one recording + transcript per student below.
const REC_A1 = randomUUID(); // student.a1, Klas 1 (teacher.a1)
const REC_A3 = randomUUID(); // student.a3, Klas 2 (teacher.a2)
const REC_B1 = randomUUID(); // student.b1, school B (teacher.b1)
const ALL = [REC_A1, REC_A3, REC_B1];

async function visibleTranscripts(user: SeedUsername) {
  const { data, error } = await as(user)
    .from("transcripts")
    .select("recording_id")
    .in("recording_id", ALL);
  expect(error).toBeNull();
  return sorted(data!.map((t) => t.recording_id));
}

beforeAll(async () => {
  const base = {
    content_type: "audio/wav",
    duration_s: 10,
    recorded_at: new Date().toISOString(),
    status: "done" as const,
  };
  const recordings = [
    { ...base, id: REC_A1, school_id: SCHOOL_A, user_id: userId("student.a1") },
    { ...base, id: REC_A3, school_id: SCHOOL_A, user_id: userId("student.a3") },
    { ...base, id: REC_B1, school_id: SCHOOL_B, user_id: userId("student.b1") },
  ];
  const { error } = await service().from("recordings").insert(recordings);
  expect(error).toBeNull();

  const { error: transcriptError } = await service()
    .from("transcripts")
    .insert(
      recordings.map((r) => ({
        recording_id: r.id,
        school_id: r.school_id,
        text: "Test transcript",
        provider: "kdg",
        model: "test",
      })),
    );
  expect(transcriptError).toBeNull();
});

afterAll(async () => {
  // Transcripts go with their recordings (on delete cascade).
  await service().from("recordings").delete().in("id", ALL);
});

describe("transcripts", () => {
  describe("read: same rights as the recording", () => {
    it("a student sees only the transcripts of their own recordings", async () => {
      expect(await visibleTranscripts("student.a1")).toEqual([REC_A1]);
    });

    it("a classmate does not see another student's transcript", async () => {
      expect(await visibleTranscripts("student.a2")).toEqual([]);
    });

    it("a teacher sees transcripts of students in their classes only", async () => {
      expect(await visibleTranscripts("teacher.a1")).toEqual([REC_A1]);
      expect(await visibleTranscripts("teacher.a2")).toEqual([REC_A3]);
    });

    it("an admin sees every transcript in their school and none from another school", async () => {
      expect(await visibleTranscripts("admin.a")).toEqual(sorted([REC_A1, REC_A3]));
    });

    it("a teacher in another school sees only their own students' transcripts", async () => {
      expect(await visibleTranscripts("teacher.b1")).toEqual([REC_B1]);
    });

    it("anon sees nothing", async () => {
      expectNoRows(await anon().from("transcripts").select("id"));
    });
  });

  describe("write: only the pipeline (service role)", () => {
    it("a student cannot create a transcript", async () => {
      expectRefused(
        await as("student.a1").from("transcripts").insert({
          recording_id: REC_A1,
          school_id: SCHOOL_A,
          text: "fake",
          provider: "kdg",
          model: "test",
        }),
      );
    });

    it("a student cannot change their own transcript (yet)", async () => {
      expectRefused(
        await as("student.a1")
          .from("transcripts")
          .update({ text: "changed" })
          .eq("recording_id", REC_A1),
      );
    });

    it("a teacher cannot change a student's transcript", async () => {
      expectRefused(
        await as("teacher.a1")
          .from("transcripts")
          .update({ text: "changed" })
          .eq("recording_id", REC_A1),
      );
    });

    it("an admin cannot delete transcripts", async () => {
      expectRefused(
        await as("admin.a").from("transcripts").delete().eq("recording_id", REC_A1),
      );
    });
  });
});
