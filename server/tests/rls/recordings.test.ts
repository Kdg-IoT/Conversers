import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCHOOL_A, SCHOOL_B, type SeedUsername } from "../fixtures/seed-data";
import { anon, as, service, userId } from "./clients";
import { expectNoRows, expectRefused, sorted } from "./expect";

// One recording per student below; see the classes in tests/fixtures/seed-data.ts.
const REC_A1 = randomUUID(); // student.a1, Klas 1 (teacher.a1)
const REC_A3 = randomUUID(); // student.a3, Klas 2 (teacher.a2)
const REC_B1 = randomUUID(); // student.b1, school B (teacher.b1)
const ALL = [REC_A1, REC_A3, REC_B1];

async function visibleRecordings(user: SeedUsername) {
  const { data, error } = await as(user).from("recordings").select("id").in("id", ALL);
  expect(error).toBeNull();
  return sorted(data!.map((r) => r.id));
}

beforeAll(async () => {
  const base = {
    content_type: "audio/wav",
    duration_s: 10,
    recorded_at: new Date().toISOString(),
  };
  const { error } = await service()
    .from("recordings")
    .insert([
      { ...base, id: REC_A1, school_id: SCHOOL_A, user_id: userId("student.a1") },
      { ...base, id: REC_A3, school_id: SCHOOL_A, user_id: userId("student.a3") },
      { ...base, id: REC_B1, school_id: SCHOOL_B, user_id: userId("student.b1") },
    ]);
  expect(error).toBeNull();
});

afterAll(async () => {
  await service().from("recordings").delete().in("id", ALL);
});

describe("recordings", () => {
  describe("read", () => {
    it("a student sees only their own recordings", async () => {
      expect(await visibleRecordings("student.a1")).toEqual([REC_A1]);
    });

    it("a classmate does not see another student's recordings", async () => {
      expect(await visibleRecordings("student.a2")).toEqual([]);
    });

    it("a teacher sees recordings of students in their classes only", async () => {
      expect(await visibleRecordings("teacher.a1")).toEqual([REC_A1]);
      expect(await visibleRecordings("teacher.a2")).toEqual([REC_A3]);
    });

    it("an admin sees every recording in their school and none from another school", async () => {
      expect(await visibleRecordings("admin.a")).toEqual(sorted([REC_A1, REC_A3]));
    });

    it("a teacher in another school sees only their own students' recordings", async () => {
      expect(await visibleRecordings("teacher.b1")).toEqual([REC_B1]);
    });

    it("anon sees nothing", async () => {
      expectNoRows(await anon().from("recordings").select("id"));
    });
  });

  describe("write", () => {
    it("a student cannot create a recording via the API", async () => {
      expectRefused(
        await as("student.a1").from("recordings").insert({
          school_id: SCHOOL_A,
          user_id: userId("student.a1"),
          content_type: "audio/wav",
          duration_s: 1,
          recorded_at: new Date().toISOString(),
        }),
      );
    });

    it("a student cannot change the status of their own recording", async () => {
      expectRefused(
        await as("student.a1").from("recordings").update({ status: "done" }).eq("id", REC_A1),
      );
    });

    it("an admin cannot delete recordings via the API", async () => {
      expectRefused(await as("admin.a").from("recordings").delete().eq("id", REC_A1));
    });
  });
});
