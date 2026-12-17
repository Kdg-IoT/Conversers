import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generateDeviceToken, hashDeviceToken } from "@/lib/devices/token";
import { generateLinkCode } from "@/lib/devices/link-code";
import { SCHOOL_A, SCHOOL_B } from "../fixtures/seed-data";
import { anon, as, service, userId } from "./clients";
import { expectRefused } from "./expect";

const FREE_A = randomUUID(); // school A, claimed in the tests
const TAKEN_A = randomUUID(); // school A, already linked to student.a2
const FREE_B = randomUUID(); // school B
const DEVICES = [FREE_A, TAKEN_A, FREE_B];

const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

async function addCode(deviceId: string, schoolId: string, expiresAt = inMinutes(15)) {
  const code = generateLinkCode();
  const { error } = await service()
    .from("device_link_codes")
    .insert({ device_id: deviceId, school_id: schoolId, code, expires_at: expiresAt });
  expect(error).toBeNull();
  return code;
}

async function deviceOwner(deviceId: string) {
  const { data } = await service().from("devices").select("user_id").eq("id", deviceId).single();
  return data!.user_id;
}

beforeAll(async () => {
  const { error } = await service()
    .from("devices")
    .insert([
      { id: FREE_A, school_id: SCHOOL_A, name: "Claim me" },
      {
        id: TAKEN_A,
        school_id: SCHOOL_A,
        name: "Taken",
        user_id: userId("student.a2"),
        linked_at: new Date().toISOString(),
      },
      { id: FREE_B, school_id: SCHOOL_B, name: "School B device" },
    ].map((d) => ({ ...d, token_hash: hashDeviceToken(generateDeviceToken()) })));
  expect(error).toBeNull();
});

afterAll(async () => {
  // Link codes go with their devices (on delete cascade).
  await service().from("devices").delete().in("id", DEVICES);
});

describe("device_link_codes", () => {
  it("nobody reads link codes via the API, not even an admin", async () => {
    expectRefused(await as("admin.a").from("device_link_codes").select("code"));
    expectRefused(await as("student.a1").from("device_link_codes").select("code"));
    expectRefused(await anon().from("device_link_codes").select("code"));
  });

  it("nobody creates link codes via the API", async () => {
    expectRefused(
      await as("admin.a").from("device_link_codes").insert({
        device_id: FREE_A,
        school_id: SCHOOL_A,
        code: generateLinkCode(),
        expires_at: inMinutes(15),
      }),
    );
  });
});

describe("claim_device", () => {
  it("rejects an expired code", async () => {
    const code = await addCode(FREE_A, SCHOOL_A, inMinutes(-1));
    const { error } = await as("student.a1").rpc("claim_device", { p_code: code });
    expect(error?.message).toBe("link_code_invalid");
    expect(await deviceOwner(FREE_A)).toBeNull();
  });

  it("rejects a code for a device in another school", async () => {
    const code = await addCode(FREE_B, SCHOOL_B);
    const { error } = await as("student.a1").rpc("claim_device", { p_code: code });
    expect(error?.message).toBe("link_code_invalid");
    expect(await deviceOwner(FREE_B)).toBeNull();
  });

  it("rejects a device that is already linked to someone else", async () => {
    const code = await addCode(TAKEN_A, SCHOOL_A);
    const { error } = await as("student.a1").rpc("claim_device", { p_code: code });
    expect(error?.message).toBe("device_already_linked");
    expect(await deviceOwner(TAKEN_A)).toBe(userId("student.a2"));
  });

  it("anon cannot claim a device", async () => {
    const code = await addCode(FREE_A, SCHOOL_A);
    const { error } = await anon().rpc("claim_device", { p_code: code });
    expect(error).not.toBeNull();
    expect(await deviceOwner(FREE_A)).toBeNull();
  });

  it("links the device to the caller with a valid code (case-insensitive)", async () => {
    const code = await addCode(FREE_A, SCHOOL_A);
    const { data, error } = await as("student.a1").rpc("claim_device", {
      p_code: code.toLowerCase(),
    });
    expect(error).toBeNull();
    expect(data).toEqual([{ device_id: FREE_A, device_name: "Claim me" }]);
    expect(await deviceOwner(FREE_A)).toBe(userId("student.a1"));

    // One-time use.
    const again = await as("student.a3").rpc("claim_device", { p_code: code });
    expect(again.error?.message).toBe("link_code_invalid");
  });
});
