/**
 * Seed data for the dev project. Used by scripts/seed.ts and the RLS tests.
 * Passwords are not here: every seed user gets SEED_PASSWORD from .env.local.
 */

export type SeedRole = "student" | "teacher" | "admin";

export const SCHOOL_A = "a0000000-0000-4000-8000-000000000001";
export const SCHOOL_B = "b0000000-0000-4000-8000-000000000001";

export const seedSchools = [
  { id: SCHOOL_A, name: "School of Work Gent" },
  { id: SCHOOL_B, name: "Testschool B" },
] as const;

export type SeedUser = {
  username: string;
  fullName: string;
  role: SeedRole;
  schoolId: string;
};

export const seedUsers = [
  { username: "admin.a", fullName: "Admin A", role: "admin", schoolId: SCHOOL_A },
  { username: "teacher.a1", fullName: "Teacher A1", role: "teacher", schoolId: SCHOOL_A },
  { username: "teacher.a2", fullName: "Teacher A2", role: "teacher", schoolId: SCHOOL_A },
  { username: "student.a1", fullName: "Student A1", role: "student", schoolId: SCHOOL_A },
  { username: "student.a2", fullName: "Student A2", role: "student", schoolId: SCHOOL_A },
  { username: "student.a3", fullName: "Student A3", role: "student", schoolId: SCHOOL_A },
  { username: "student.a4", fullName: "Student A4", role: "student", schoolId: SCHOOL_A },
  { username: "teacher.b1", fullName: "Teacher B1", role: "teacher", schoolId: SCHOOL_B },
  { username: "student.b1", fullName: "Student B1", role: "student", schoolId: SCHOOL_B },
] as const satisfies readonly SeedUser[];

export type SeedUsername = (typeof seedUsers)[number]["username"];

export const CLASS_A1 = "a0000000-0000-4000-8000-0000000000c1";
export const CLASS_A2 = "a0000000-0000-4000-8000-0000000000c2";
export const CLASS_B1 = "b0000000-0000-4000-8000-0000000000c1";

export type SeedClass = {
  id: string;
  schoolId: string;
  name: string;
  teachers: readonly SeedUsername[];
  students: readonly SeedUsername[];
};

export const seedClasses = [
  {
    id: CLASS_A1,
    schoolId: SCHOOL_A,
    name: "Klas 1",
    teachers: ["teacher.a1"],
    students: ["student.a1", "student.a2"],
  },
  {
    id: CLASS_A2,
    schoolId: SCHOOL_A,
    name: "Klas 2",
    teachers: ["teacher.a2"],
    students: ["student.a3", "student.a4"],
  },
  {
    id: CLASS_B1,
    schoolId: SCHOOL_B,
    name: "Klas B",
    teachers: ["teacher.b1"],
    students: ["student.b1"],
  },
] as const satisfies readonly SeedClass[];
