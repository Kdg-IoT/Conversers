import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generateDeviceToken, hashDeviceToken } from "@/lib/devices/token";
import { SCHOOL_A, SCHOOL_B, type SeedUsername } from "../fixtures/seed-data";
import { anon, as, service, userId } from "./clients";
import { expectNoRows, expectRefused, sorted } from "./expect";

// Test devices, created with the service role and removed afterwards.
const LINKED_A = randomUUID(); // school A, linked to student.a1
const FREE_A = randomUUID(); // school A, not linked
const LINKED_B = randomUUID(); // school B, linked to student.b1
const ALL = [LINKED_A, FREE_A, LINKED_B];

async function visibleDevices(user: SeedUsername) {
  const { data, error } = await as(user).from("devices").select("id").in("id", ALL);
  expect(error).toBeNull();
  return sorted(data!.map((d) => d.id));
}

beforeAll(async () => {
  const now = new Date().toISOString();
  const { error } = await service()
    .from("devices")
    .insert([
      { id: LINKED_A, school_id: SCHOOL_A, name: "Test linked A", user_id: userId("student.a1"), linked_at: now },
      { id: FREE_A, school_id: SCHOOL_A, name: "Test free A" },
      { id: LINKED_B, school_id: SCHOOL_B, name: "Test linked B", user_id: userId("student.b1"), linked_at: now },
    ].map((d) => ({ ...d, token_hash: hashDeviceToken(generateDeviceToken()) })));
  expect(error).toBeNull();
});

afterAll(async () => {
  await service().from("devices").delete().in("id", ALL);
});

describe("devices", () => {
  describe("read", () => {
    it("a student sees only the device linked to them", async () => {
      expect(await visibleDevices("student.a1")).toEqual([LINKED_A]);
    });

    it("a student without a device sees none", async () => {
      expect(await visibleDevices("student.a2")).toEqual([]);
    });

    it("a teacher does not see their students' devices", async () => {
      expect(await visibleDevices("teacher.a1")).toEqual([]);
    });

    it("an admin sees every device in their school and none from another school", async () => {
      expect(await visibleDevices("admin.a")).toEqual(sorted([LINKED_A, FREE_A]));
    });

    it("nobody can read token hashes, not even an admin or the owner", async () => {
      expectRefused(await as("admin.a").from("devices").select("token_hash"));
      expectRefused(await as("student.a1").from("devices").select("token_hash"));
    });

    it("anon sees nothing", async () => {
      expectNoRows(await anon().from("devices").select("id"));
    });
  });

  describe("write", () => {
    it("a student cannot claim a free device by updating it", async () => {
      expectRefused(
        await as("student.a2")
          .from("devices")
          .update({ user_id: userId("student.a2") })
          .eq("id", FREE_A),
      );
    });

    it("an admin cannot create devices via the API", async () => {
      expectRefused(
        await as("admin.a").from("devices").insert({
          school_id: SCHOOL_A,
          name: "Rogue",
          token_hash: hashDeviceToken(generateDeviceToken()),
        }),
      );
    });

    it("an admin cannot delete devices via the API", async () => {
      expectRefused(await as("admin.a").from("devices").delete().eq("id", FREE_A));
    });
  });
});
