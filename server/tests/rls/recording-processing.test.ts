import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCHOOL_A } from "../fixtures/seed-data";
import { anon, as, service, userId } from "./clients";
import { expectRefused } from "./expect";

const REC = randomUUID();
const args = { p_recording_id: REC, p_max_attempts: 3, p_stale_after_s: 900 };

async function status() {
  const { data } = await service()
    .from("recordings")
    .select("status, attempts")
    .eq("id", REC)
    .single();
  return data;
}

beforeAll(async () => {
  const { error } = await service().from("recordings").insert({
    id: REC,
    school_id: SCHOOL_A,
    user_id: userId("student.a1"),
    content_type: "audio/wav",
    duration_s: 10,
    recorded_at: new Date().toISOString(),
    status: "uploaded",
    storage_path: `${SCHOOL_A}/${REC}.wav`,
  });
  expect(error).toBeNull();
});

afterAll(async () => {
  await service().from("recordings").delete().eq("id", REC);
});

describe("claim_recording_for_processing", () => {
  it("users and anon cannot call it", async () => {
    expectRefused(await as("student.a1").rpc("claim_recording_for_processing", args));
    expectRefused(await as("admin.a").rpc("claim_recording_for_processing", args));
    expectRefused(await anon().rpc("claim_recording_for_processing", args));
    expect(await status()).toEqual({ status: "uploaded", attempts: 0 });
  });

  it("the service role claims an uploaded recording once", async () => {
    const first = await service().rpc("claim_recording_for_processing", args);
    expect(first.error).toBeNull();
    expect(first.data?.map((r) => r.id)).toEqual([REC]);
    expect(await status()).toEqual({ status: "processing", attempts: 1 });

    // A second run while the first is busy gets nothing.
    const second = await service().rpc("claim_recording_for_processing", args);
    expect(second.data).toEqual([]);
  });

  it("does not claim when no attempts are left", async () => {
    await service().from("recordings").update({ status: "failed", attempts: 3 }).eq("id", REC);
    const result = await service().rpc("claim_recording_for_processing", args);
    expect(result.data).toEqual([]);
  });
});
