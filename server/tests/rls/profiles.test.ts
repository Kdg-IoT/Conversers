import { afterAll, describe, expect, it } from "vitest";
import { SCHOOL_B, seedUsers, type SeedUsername } from "../fixtures/seed-data";
import { anon, as, service, userId } from "./clients";
import { expectNoRows, expectRefused, sorted } from "./expect";

async function visibleUsernames(user: SeedUsername) {
  const { data, error } = await as(user).from("profiles").select("username");
  expect(error).toBeNull();
  return sorted(data!.map((p) => p.username));
}

describe("profiles", () => {
  describe("read", () => {
    it("a student sees only themselves", async () => {
      expect(await visibleUsernames("student.a1")).toEqual(["student.a1"]);
    });

    it("a teacher sees themselves and the students in their classes only", async () => {
      // Not teacher.a2 (other teacher), not student.a3/a4 (other class), not the admin.
      expect(await visibleUsernames("teacher.a1")).toEqual(
        sorted(["teacher.a1", "student.a1", "student.a2"]),
      );
    });

    it("an admin sees everyone in their school and nobody from another school", async () => {
      const schoolA = seedUsers
        .filter((u) => u.schoolId !== SCHOOL_B)
        .map((u) => u.username);
      expect(await visibleUsernames("admin.a")).toEqual(sorted(schoolA));
    });

    it("a teacher in another school sees only their own students", async () => {
      expect(await visibleUsernames("teacher.b1")).toEqual(
        sorted(["teacher.b1", "student.b1"]),
      );
    });

    it("anon sees nothing", async () => {
      expectNoRows(await anon().from("profiles").select("id"));
    });
  });

  describe("update", () => {
    afterAll(async () => {
      // Restore seed values.
      for (const u of seedUsers) {
        await service()
          .from("profiles")
          .update({ full_name: u.fullName, role: u.role })
          .eq("id", userId(u.username));
      }
    });

    it("a student cannot make themselves admin", async () => {
      const result = await as("student.a1")
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", userId("student.a1"))
        .select();
      expectNoRows(result);
    });

    it("a teacher cannot edit their students", async () => {
      const result = await as("teacher.a1")
        .from("profiles")
        .update({ full_name: "Hacked" })
        .eq("id", userId("student.a1"))
        .select();
      expectNoRows(result);
    });

    it("an admin can edit a profile in their school", async () => {
      const { data, error } = await as("admin.a")
        .from("profiles")
        .update({ full_name: "Renamed Student" })
        .eq("id", userId("student.a1"))
        .select("full_name");
      expect(error).toBeNull();
      expect(data).toEqual([{ full_name: "Renamed Student" }]);
    });

    it("an admin cannot edit a profile in another school", async () => {
      const result = await as("admin.a")
        .from("profiles")
        .update({ full_name: "Hacked" })
        .eq("id", userId("student.b1"))
        .select();
      expectNoRows(result);
    });

    it("an admin cannot move a profile to another school", async () => {
      expectRefused(
        await as("admin.a")
          .from("profiles")
          .update({ school_id: SCHOOL_B })
          .eq("id", userId("student.a1")),
      );
    });

    it("an admin cannot change a username", async () => {
      expectRefused(
        await as("admin.a")
          .from("profiles")
          .update({ username: "renamed" })
          .eq("id", userId("student.a1")),
      );
    });
  });

  describe("insert and delete", () => {
    it("an admin cannot create profiles via the API", async () => {
      expectRefused(
        await as("admin.a").from("profiles").insert({
          id: userId("student.b1"),
          school_id: SCHOOL_B,
          role: "student",
          username: "fake.user",
          full_name: "Fake",
        }),
      );
    });

    it("an admin cannot delete profiles via the API", async () => {
      expectRefused(
        await as("admin.a").from("profiles").delete().eq("id", userId("student.a1")),
      );
    });
  });
});
