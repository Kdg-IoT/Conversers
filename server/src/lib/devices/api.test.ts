import { describe, expect, it } from "vitest";
import { completeUploadSchema, createUploadSchema, deviceError, parseJsonBody } from "./api";

describe("createUploadSchema", () => {
  const valid = {
    recorded_at: "2026-12-16T10:15:00Z",
    duration_s: 120,
    content_type: "audio/wav",
  };

  it("accepts the documented body", () => {
    expect(createUploadSchema.parse(valid)).toEqual(valid);
    expect(
      createUploadSchema.safeParse({ ...valid, recorded_at: "2026-12-16T10:15:00+01:00" })
        .success,
    ).toBe(true);
  });

  it.each([
    { recorded_at: "yesterday" },
    { duration_s: 0 },
    { duration_s: 1.5 },
    { content_type: "audio/mpeg" },
    { duration_s: undefined },
  ])("rejects %j", (change) => {
    expect(createUploadSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  });
});

describe("completeUploadSchema", () => {
  it("needs a positive integer size", () => {
    expect(completeUploadSchema.safeParse({ size_bytes: 44 }).success).toBe(true);
    expect(completeUploadSchema.safeParse({ size_bytes: 0 }).success).toBe(false);
    expect(completeUploadSchema.safeParse({}).success).toBe(false);
  });
});

describe("parseJsonBody", () => {
  const post = (body: string) => new Request("http://x", { method: "POST", body });

  it("returns null for broken JSON", async () => {
    expect(await parseJsonBody(post("{"), completeUploadSchema)).toBeNull();
  });

  it("returns the parsed body", async () => {
    expect(await parseJsonBody(post('{"size_bytes":10}'), completeUploadSchema)).toEqual({
      size_bytes: 10,
    });
  });
});

describe("deviceError", () => {
  it.each([
    ["unauthorized", 401],
    ["not_linked", 409],
    ["too_large", 413],
  ] as const)("%s → %i", async (code, status) => {
    const res = deviceError(code);
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: code });
  });
});
