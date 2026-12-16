import { describe, expect, it } from "vitest";
import { SCHOOL_A, SCHOOL_B, type SeedUsername } from "../fixtures/seed-data";
import { anon, as } from "./clients";
import { expectNoRows, expectRefused } from "./expect";

describe("schools", () => {
  describe("read", () => {
    it.each<[SeedUsername, string]>([
      ["student.a1", SCHOOL_A],
      ["teacher.a1", SCHOOL_A],
      ["admin.a", SCHOOL_A],
      ["student.b1", SCHOOL_B],
      ["teacher.b1", SCHOOL_B],
    ])("%s sees only their own school", async (user, school) => {
      const { data, error } = await as(user).from("schools").select("id");
      expect(error).toBeNull();
      expect(data?.map((s) => s.id)).toEqual([school]);
    });

    it("anon sees nothing", async () => {
      expectNoRows(await anon().from("schools").select("id"));
    });
  });

  describe("write", () => {
    it.each<SeedUsername>(["student.a1", "teacher.a1", "admin.a"])(
      "%s cannot create a school",
      async (user) => {
        expectRefused(await as(user).from("schools").insert({ name: "Evil school" }));
      },
    );

    it("admin cannot rename their school", async () => {
      expectRefused(
        await as("admin.a").from("schools").update({ name: "Renamed" }).eq("id", SCHOOL_A),
      );
    });

    it("admin cannot delete their school", async () => {
      expectRefused(await as("admin.a").from("schools").delete().eq("id", SCHOOL_A));
    });
  });
});
