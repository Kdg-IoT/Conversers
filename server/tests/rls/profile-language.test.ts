import { afterAll, describe, expect, it } from "vitest";
import { as, service, userId } from "./clients";
import { expectNoRows } from "./expect";

// profiles.language: the transcription language per user (docs/DECISIONS.md #35).

async function languageOf(username: Parameters<typeof userId>[0]) {
  const { data } = await service()
    .from("profiles")
    .select("language")
    .eq("id", userId(username))
    .single();
  return data?.language;
}

afterAll(async () => {
  await service()
    .from("profiles")
    .update({ language: "nl" })
    .in("id", [userId("student.a1"), userId("student.b1")]);
});

describe("profiles.language", () => {
  it("is Dutch by default and readable by the user", async () => {
    const { data, error } = await as("student.a1")
      .from("profiles")
      .select("language")
      .eq("id", userId("student.a1"));
    expect(error).toBeNull();
    expect(data).toEqual([{ language: "nl" }]);
  });

  it("an admin sets the language of a user in their school", async () => {
    const { data, error } = await as("admin.a")
      .from("profiles")
      .update({ language: "fr" })
      .eq("id", userId("student.a1"))
      .select("language");
    expect(error).toBeNull();
    expect(data).toEqual([{ language: "fr" }]);
  });

  it("an admin cannot set the language of a user in another school", async () => {
    expectNoRows(
      await as("admin.a")
        .from("profiles")
        .update({ language: "en" })
        .eq("id", userId("student.b1"))
        .select("language"),
    );
    expect(await languageOf("student.b1")).toBe("nl");
  });

  it("a student cannot change their own language", async () => {
    const before = await languageOf("student.a1");
    expectNoRows(
      await as("student.a1")
        .from("profiles")
        .update({ language: "en" })
        .eq("id", userId("student.a1"))
        .select("language"),
    );
    expect(await languageOf("student.a1")).toBe(before);
  });

  it("only nl, fr and en are allowed", async () => {
    const { error } = await service()
      .from("profiles")
      .update({ language: "de" })
      .eq("id", userId("student.a1"));
    expect(error?.code).toBe("23514"); // check_violation
  });
});

describe("profiles.language: a teacher", () => {
  it("cannot change a student's language", async () => {
    const before = await languageOf("student.a1");
    const result = await as("teacher.a1")
      .from("profiles")
      .update({ language: "en" })
      .eq("id", userId("student.a1"))
      .select("language");
    expectNoRows(result);
    expect(await languageOf("student.a1")).toBe(before);
  });
});

