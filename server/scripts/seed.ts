/**
 * Seeds the DEV Supabase project: schools, users (+ profiles), classes and
 * class memberships from tests/fixtures/seed-data.ts. Safe to run repeatedly.
 *
 *   npm run db:seed
 *
 * Needs in .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 * SEED_PASSWORD (min 12 chars; every seed user gets this password).
 */
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/types/database.ts";
import { usernameToEmail } from "../src/lib/auth/username.ts";
import {
  seedClasses,
  seedSchools,
  seedUsers,
} from "../tests/fixtures/seed-data.ts";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name} in .env.local`);
    process.exit(1);
  }
  return value;
}

const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
const serviceKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
const password = requireEnv("SEED_PASSWORD");
if (password.length < 12) {
  console.error("SEED_PASSWORD must be at least 12 characters");
  process.exit(1);
}

const db = createClient<Database>(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function check(error: { message: string } | null, step: string) {
  if (error) {
    console.error(`${step} failed: ${error.message}`);
    process.exit(1);
  }
}

async function existingUserIdsByEmail(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    check(error, "List users");
    for (const user of data.users) {
      if (user.email) ids.set(user.email, user.id);
    }
    if (data.users.length < 1000) return ids;
  }
}

async function main() {
  const { error: schoolsError } = await db.from("schools").upsert([...seedSchools]);
  check(schoolsError, "Schools");
  console.log(`✓ ${seedSchools.length} schools`);

  const existing = await existingUserIdsByEmail();
  const userIds = new Map<string, string>();

  for (const user of seedUsers) {
    const email = usernameToEmail(user.username);
    let id = existing.get(email);
    if (id) {
      // Keep the password in sync with SEED_PASSWORD.
      const { error } = await db.auth.admin.updateUserById(id, { password });
      check(error, `Update ${user.username}`);
    } else {
      const { data, error } = await db.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      check(error, `Create ${user.username}`);
      id = data.user!.id;
    }
    userIds.set(user.username, id);
  }

  const { error: profilesError } = await db.from("profiles").upsert(
    seedUsers.map((u) => ({
      id: userIds.get(u.username)!,
      school_id: u.schoolId,
      role: u.role,
      username: u.username,
      full_name: u.fullName,
    })),
  );
  check(profilesError, "Profiles");
  console.log(`✓ ${seedUsers.length} users with profiles`);

  const { error: classesError } = await db.from("classes").upsert(
    seedClasses.map((c) => ({ id: c.id, school_id: c.schoolId, name: c.name })),
  );
  check(classesError, "Classes");

  const { error: teachersError } = await db.from("class_teachers").upsert(
    seedClasses.flatMap((c) =>
      c.teachers.map((t) => ({
        class_id: c.id,
        teacher_id: userIds.get(t)!,
        school_id: c.schoolId,
      })),
    ),
    { ignoreDuplicates: true },
  );
  check(teachersError, "Class teachers");

  const { error: studentsError } = await db.from("class_students").upsert(
    seedClasses.flatMap((c) =>
      c.students.map((s) => ({
        class_id: c.id,
        student_id: userIds.get(s)!,
        school_id: c.schoolId,
      })),
    ),
    { ignoreDuplicates: true },
  );
  check(studentsError, "Class students");
  console.log(`✓ ${seedClasses.length} classes with members`);

  console.log("\nDone. Log in with any seed username and SEED_PASSWORD.");
}

await main();
