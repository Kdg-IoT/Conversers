import { afterEach, describe, expect, it } from "vitest";
import { CLASS_A1, CLASS_A2, CLASS_B1, SCHOOL_A, SCHOOL_B } from "../fixtures/seed-data";
import { anon, as, service, userId } from "./clients";
import { expectNoRows, expectRefused, sorted } from "./expect";

describe("class_students", () => {
  afterEach(async () => {
    // Undo anything a test added or removed.
    await service()
      .from("class_students")
      .delete()
      .eq("class_id", CLASS_A2)
      .eq("student_id", userId("student.a1"));
    await service().from("class_students").upsert(
      { class_id: CLASS_A1, student_id: userId("student.a2"), school_id: SCHOOL_A },
      { ignoreDuplicates: true },
    );
  });

  describe("read", () => {
    it("a student sees only their own membership, not their classmates", async () => {
      const { data, error } = await as("student.a1").from("class_students").select("student_id");
      expect(error).toBeNull();
      expect(data!.map((r) => r.student_id)).toEqual([userId("student.a1")]);
    });

    it("a teacher sees the memberships of their classes only", async () => {
      const { data, error } = await as("teacher.a1").from("class_students").select("student_id");
      expect(error).toBeNull();
      expect(sorted(data!.map((r) => r.student_id))).toEqual(
        sorted([userId("student.a1"), userId("student.a2")]),
      );
    });

    it("an admin sees all memberships in their school only", async () => {
      const { data, error } = await as("admin.a").from("class_students").select("school_id");
      expect(error).toBeNull();
      expect(data).toHaveLength(4);
      expect(data!.every((r) => r.school_id === SCHOOL_A)).toBe(true);
    });

    it("anon sees nothing", async () => {
      expectNoRows(await anon().from("class_students").select("class_id"));
    });
  });

  describe("write", () => {
    it("a teacher cannot add a student to their class", async () => {
      expectRefused(
        await as("teacher.a1").from("class_students").insert({
          class_id: CLASS_A1,
          student_id: userId("student.a3"),
          school_id: SCHOOL_A,
        }),
      );
    });

    it("a student cannot join another class", async () => {
      expectRefused(
        await as("student.a1").from("class_students").insert({
          class_id: CLASS_A2,
          student_id: userId("student.a1"),
          school_id: SCHOOL_A,
        }),
      );
    });

    it("an admin can add a student to a class in their school", async () => {
      const { error } = await as("admin.a").from("class_students").insert({
        class_id: CLASS_A2,
        student_id: userId("student.a1"),
        school_id: SCHOOL_A,
      });
      expect(error).toBeNull();
    });

    it("an admin can remove a student from a class in their school", async () => {
      const { data, error } = await as("admin.a")
        .from("class_students")
        .delete()
        .eq("class_id", CLASS_A1)
        .eq("student_id", userId("student.a2"))
        .select();
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    });

    it("an admin cannot add a student from another school to their class", async () => {
      // Claiming school A: the composite foreign key rejects the B student.
      const sameSchoolClaim = await as("admin.a").from("class_students").insert({
        class_id: CLASS_A1,
        student_id: userId("student.b1"),
        school_id: SCHOOL_A,
      });
      expect(sameSchoolClaim.error).not.toBeNull();

      // Claiming school B: RLS rejects it.
      expectRefused(
        await as("admin.a").from("class_students").insert({
          class_id: CLASS_B1,
          student_id: userId("student.b1"),
          school_id: SCHOOL_B,
        }),
      );
    });

    it("an admin cannot add a teacher as a student", async () => {
      const { error } = await as("admin.a").from("class_students").insert({
        class_id: CLASS_A2,
        student_id: userId("teacher.a1"),
        school_id: SCHOOL_A,
      });
      expect(error?.code).toBe("23514"); // check_violation from the role trigger
    });

    it("an admin cannot remove memberships in another school", async () => {
      expectNoRows(
        await as("admin.a").from("class_students").delete().eq("class_id", CLASS_B1).select(),
      );
    });
  });
});

describe("class_teachers", () => {
  describe("read", () => {
    it("a teacher sees only their own memberships, not other teachers", async () => {
      const { data, error } = await as("teacher.a1").from("class_teachers").select("teacher_id");
      expect(error).toBeNull();
      expect(data!.map((r) => r.teacher_id)).toEqual([userId("teacher.a1")]);
    });

    it("a student sees no teacher memberships", async () => {
      expectNoRows(await as("student.a1").from("class_teachers").select("teacher_id"));
    });

    it("an admin sees all teacher memberships in their school only", async () => {
      const { data, error } = await as("admin.a").from("class_teachers").select("teacher_id");
      expect(error).toBeNull();
      expect(sorted(data!.map((r) => r.teacher_id))).toEqual(
        sorted([userId("teacher.a1"), userId("teacher.a2")]),
      );
    });

    it("anon sees nothing", async () => {
      expectNoRows(await anon().from("class_teachers").select("class_id"));
    });
  });

  describe("write", () => {
    it("a teacher cannot add themselves to another class", async () => {
      expectRefused(
        await as("teacher.a1").from("class_teachers").insert({
          class_id: CLASS_A2,
          teacher_id: userId("teacher.a1"),
          school_id: SCHOOL_A,
        }),
      );
    });

    it("an admin cannot add a student as a teacher", async () => {
      const { error } = await as("admin.a").from("class_teachers").insert({
        class_id: CLASS_A1,
        teacher_id: userId("student.a3"),
        school_id: SCHOOL_A,
      });
      expect(error?.code).toBe("23514");
    });

    it("an admin cannot add a teacher to a class in another school", async () => {
      expectRefused(
        await as("admin.a").from("class_teachers").insert({
          class_id: CLASS_B1,
          teacher_id: userId("teacher.b1"),
          school_id: SCHOOL_B,
        }),
      );
    });
  });
});

describe("helper functions", () => {
  it("are not callable through the API", async () => {
    const { error } = await as("teacher.a1").rpc(
      // @ts-expect-error: private schema functions are not in the public API types
      "teacher_can_see_student",
      { p_student_id: userId("student.a1") },
    );
    expect(error).not.toBeNull();
  });
});
