-- Classes and class membership (students and teachers).
--
-- Access (docs/DECISIONS.md):
--   classes        : admins: all classes in their school (read + write).
--                    teachers/students: only classes they are in (read).
--   class_students : admins: all (read + write). students: own rows.
--                    teachers: rows of classes they teach.
--   class_teachers : admins: all (read + write). teachers: own rows.
--                    Students can't see who else is in a class, and teachers
--                    can't see other teachers.
--   profiles       : teachers may read profiles of students in their classes
--                    (via private.teacher_can_see_student, which recordings
--                    will reuse).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.classes (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null references public.schools (id) on delete restrict,
  name       text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (id, school_id),
  unique (school_id, name)
);

-- Composite foreign keys on (…, school_id) make it impossible to link a class
-- and a person from different schools.
create table public.class_students (
  class_id   uuid not null,
  student_id uuid not null,
  school_id  uuid not null,
  created_at timestamptz not null default now(),
  primary key (class_id, student_id),
  foreign key (class_id, school_id)
    references public.classes (id, school_id) on delete cascade,
  foreign key (student_id, school_id)
    references public.profiles (id, school_id) on delete cascade
);

create table public.class_teachers (
  class_id   uuid not null,
  teacher_id uuid not null,
  school_id  uuid not null,
  created_at timestamptz not null default now(),
  primary key (class_id, teacher_id),
  foreign key (class_id, school_id)
    references public.classes (id, school_id) on delete cascade,
  foreign key (teacher_id, school_id)
    references public.profiles (id, school_id) on delete cascade
);

create index class_students_student_id_idx on public.class_students (student_id);
create index class_students_school_id_idx on public.class_students (school_id);
create index class_teachers_teacher_id_idx on public.class_teachers (teacher_id);
create index class_teachers_school_id_idx on public.class_teachers (school_id);

-- ---------------------------------------------------------------------------
-- Members must have the right role (a teacher can't be added as a student).
-- ---------------------------------------------------------------------------

-- Trigger args: (member column name, required role).
create function private.check_class_member_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  member_id uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
  required  public.user_role := tg_argv[1]::public.user_role;
begin
  if not exists (
    select 1 from public.profiles where id = member_id and role = required
  ) then
    raise exception 'class member % must have role %', member_id, required
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function private.check_class_member_role() from public, anon, authenticated;

create trigger class_students_role_check
  before insert or update on public.class_students
  for each row execute function private.check_class_member_role('student_id', 'student');

create trigger class_teachers_role_check
  before insert or update on public.class_teachers
  for each row execute function private.check_class_member_role('teacher_id', 'teacher');

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER: avoids recursion between the policies
-- of classes, class_students and class_teachers).
-- ---------------------------------------------------------------------------

create function private.is_class_teacher(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.class_teachers
    where class_id = p_class_id and teacher_id = (select auth.uid())
  );
$$;

create function private.is_class_student(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.class_students
    where class_id = p_class_id and student_id = (select auth.uid())
  );
$$;

-- The spec's teacher access rule: the caller teaches a class the student is in.
create function private.teacher_can_see_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.class_students cs
    join public.class_teachers ct on ct.class_id = cs.class_id
    where cs.student_id = p_student_id
      and ct.teacher_id = (select auth.uid())
  );
$$;

revoke all on function private.is_class_teacher(uuid) from public, anon;
revoke all on function private.is_class_student(uuid) from public, anon;
revoke all on function private.teacher_can_see_student(uuid) from public, anon;
grant execute on function private.is_class_teacher(uuid) to authenticated;
grant execute on function private.is_class_student(uuid) to authenticated;
grant execute on function private.teacher_can_see_student(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

revoke all on table public.classes from anon, authenticated;
revoke all on table public.class_students from anon, authenticated;
revoke all on table public.class_teachers from anon, authenticated;

grant select, insert, delete on table public.classes to authenticated;
grant update (name) on table public.classes to authenticated;
-- Membership rows are only added or removed, never edited.
grant select, insert, delete on table public.class_students to authenticated;
grant select, insert, delete on table public.class_teachers to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.classes enable row level security;
alter table public.class_students enable row level security;
alter table public.class_teachers enable row level security;

-- classes ------------------------------------------------------------------

create policy "classes: admins read classes in their school"
  on public.classes for select
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

create policy "classes: members read their own classes"
  on public.classes for select
  to authenticated
  using (private.is_class_teacher(id) or private.is_class_student(id));

create policy "classes: admins insert in their school"
  on public.classes for insert
  to authenticated
  with check (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

create policy "classes: admins update in their school"
  on public.classes for update
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  )
  with check (school_id = (select private.current_school_id()));

create policy "classes: admins delete in their school"
  on public.classes for delete
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

-- class_students -----------------------------------------------------------

create policy "class_students: admins read in their school"
  on public.class_students for select
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

create policy "class_students: students read own memberships"
  on public.class_students for select
  to authenticated
  using (student_id = (select auth.uid()));

create policy "class_students: teachers read memberships of their classes"
  on public.class_students for select
  to authenticated
  using (private.is_class_teacher(class_id));

create policy "class_students: admins insert in their school"
  on public.class_students for insert
  to authenticated
  with check (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

create policy "class_students: admins delete in their school"
  on public.class_students for delete
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

-- class_teachers -----------------------------------------------------------

create policy "class_teachers: admins read in their school"
  on public.class_teachers for select
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

create policy "class_teachers: teachers read own memberships"
  on public.class_teachers for select
  to authenticated
  using (teacher_id = (select auth.uid()));

create policy "class_teachers: admins insert in their school"
  on public.class_teachers for insert
  to authenticated
  with check (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

create policy "class_teachers: admins delete in their school"
  on public.class_teachers for delete
  to authenticated
  using (
    (select private.current_user_role()) = 'admin'
    and school_id = (select private.current_school_id())
  );

-- profiles (needs class tables, so it lives here) ----------------------------

create policy "profiles: teachers read students in their classes"
  on public.profiles for select
  to authenticated
  using (
    (select private.current_user_role()) = 'teacher'
    and private.teacher_can_see_student(id)
  );
