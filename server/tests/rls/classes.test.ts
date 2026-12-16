import { afterAll, describe, expect, it } from "vitest";
import {
  CLASS_A1,
  CLASS_A2,
  CLASS_B1,
  SCHOOL_A,
  SCHOOL_B,
  type SeedUsername,
} from "../fixtures/seed-data";
import { anon, as, service } from "./clients";
import { expectNoRows, expectRefused, sorted } from "./expect";

const TEST_CLASS_NAME = "RLS test class";

describe("classes", () => {
  afterAll(async () => {
    await service().from("classes").delete().eq("name", TEST_CLASS_NAME);
    await service().from("classes").update({ name: "Klas 1" }).eq("id", CLASS_A1);
  });

  describe("read", () => {
    it.each<[SeedUsername, string[]]>([
      ["student.a1", [CLASS_A1]],
      ["student.a3", [CLASS_A2]],
      ["teacher.a1", [CLASS_A1]],
      ["teacher.a2", [CLASS_A2]],
      ["admin.a", [CLASS_A1, CLASS_A2]],
      ["teacher.b1", [CLASS_B1]],
      ["student.b1", [CLASS_B1]],
    ])("%s sees only their classes", async (user, expected) => {
      const { data, error } = await as(user).from("classes").select("id");
      expect(error).toBeNull();
      expect(sorted(data!.map((c) => c.id))).toEqual(sorted(expected));
    });

    it("anon sees nothing", async () => {
      expectNoRows(await anon().from("classes").select("id"));
    });
  });

  describe("write", () => {
    it.each<SeedUsername>(["student.a1", "teacher.a1"])(
      "%s cannot create a class",
      async (user) => {
        expectRefused(
          await as(user).from("classes").insert({ school_id: SCHOOL_A, name: TEST_CLASS_NAME }),
        );
      },
    );

    it("an admin can create a class in their school", async () => {
      const { error } = await as("admin.a")
        .from("classes")
        .insert({ school_id: SCHOOL_A, name: TEST_CLASS_NAME });
      expect(error).toBeNull();
    });

    it("an admin cannot create a class in another school", async () => {
      expectRefused(
        await as("admin.a").from("classes").insert({ school_id: SCHOOL_B, name: TEST_CLASS_NAME }),
      );
    });

    it("a teacher cannot rename their class", async () => {
      expectNoRows(
        await as("teacher.a1").from("classes").update({ name: "Hacked" }).eq("id", CLASS_A1).select(),
      );
    });

    it("an admin can rename a class in their school", async () => {
      const { data, error } = await as("admin.a")
        .from("classes")
        .update({ name: "Klas 1 renamed" })
        .eq("id", CLASS_A1)
        .select("name");
      expect(error).toBeNull();
      expect(data).toEqual([{ name: "Klas 1 renamed" }]);
    });

    it("an admin cannot rename or delete a class in another school", async () => {
      expectNoRows(
        await as("admin.a").from("classes").update({ name: "Hacked" }).eq("id", CLASS_B1).select(),
      );
      expectNoRows(await as("admin.a").from("classes").delete().eq("id", CLASS_B1).select());
    });

    it("an admin cannot move a class to another school", async () => {
      expectRefused(
        await as("admin.a").from("classes").update({ school_id: SCHOOL_B }).eq("id", CLASS_A1),
      );
    });

    it("a teacher cannot delete their class", async () => {
      expectNoRows(await as("teacher.a1").from("classes").delete().eq("id", CLASS_A1).select());
    });
  });
});
