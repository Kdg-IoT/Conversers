import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCHOOL_A } from "../fixtures/seed-data";
import { anon, as, service } from "./clients";

// The "recordings" bucket has no storage policies: only the service role and
// signed upload URLs may touch it.
const PATH = `${SCHOOL_A}/test-${randomUUID()}.wav`;
const AUDIO = new Blob([new Uint8Array(64)], { type: "audio/wav" });

beforeAll(async () => {
  const { error } = await service().storage.from("recordings").upload(PATH, AUDIO);
  expect(error).toBeNull();
});

afterAll(async () => {
  await service().storage.from("recordings").remove([PATH]);
});

describe("storage: recordings bucket", () => {
  for (const [who, client] of [
    ["admin", () => as("admin.a")],
    ["student", () => as("student.a1")],
    ["anon", anon],
  ] as const) {
    it(`${who} cannot list audio`, async () => {
      const { data } = await client().storage.from("recordings").list(SCHOOL_A);
      expect(data ?? []).toEqual([]);
    });

    it(`${who} cannot download audio`, async () => {
      const { data, error } = await client().storage.from("recordings").download(PATH);
      expect(data).toBeNull();
      expect(error).not.toBeNull();
    });

    it(`${who} cannot upload audio`, async () => {
      const path = `${SCHOOL_A}/rogue-${randomUUID()}.wav`;
      const { error } = await client().storage.from("recordings").upload(path, AUDIO);
      expect(error).not.toBeNull();
    });

    it(`${who} cannot delete audio`, async () => {
      await client().storage.from("recordings").remove([PATH]);
      const { data } = await service().storage.from("recordings").exists(PATH);
      expect(data).toBe(true);
    });
  }

  it("the bucket is private", async () => {
    const { data } = await service().storage.getBucket("recordings");
    expect(data?.public).toBe(false);
  });
});
