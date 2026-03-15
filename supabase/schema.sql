-- SchoolPay (MVP) - Supabase SQL schema
-- Run this in Supabase SQL Editor.

create extension if not exists pgcrypto;

do $$
begin
  create type public.payment_status as enum ('paid', 'late');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists schools_owner_user_id_key on public.schools(owner_user_id);

create table if not exists public.school_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

create index if not exists school_users_school_id_idx on public.school_users(school_id);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  class text not null,
  parent_phone text,
  monthly_fee integer not null default 0 check (monthly_fee >= 0),
  payment_status public.payment_status not null default 'late',
  created_at timestamptz not null default now()
);

create index if not exists students_school_id_idx on public.students(school_id);
create index if not exists students_payment_status_idx on public.students(payment_status);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  amount integer not null check (amount >= 0),
  payment_date date not null default current_date,
  billing_month date not null default date_trunc('month', current_date)::date,
  method text not null default 'cash',
  created_at timestamptz not null default now()
);

-- Backward-compatible upgrades (safe to re-run schema.sql)
alter table public.payments add column if not exists billing_month date;
update public.payments set billing_month = date_trunc('month', payment_date)::date where billing_month is null;
alter table public.payments alter column billing_month set default date_trunc('month', current_date)::date;
alter table public.payments alter column billing_month set not null;

create index if not exists payments_student_id_idx on public.payments(student_id);
create index if not exists payments_payment_date_idx on public.payments(payment_date);
create index if not exists payments_billing_month_idx on public.payments(billing_month);
create index if not exists payments_student_billing_month_idx on public.payments(student_id, billing_month);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  billing_month date not null,
  channel text not null default 'sms',
  message text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists reminders_student_billing_month_key on public.reminders(student_id, billing_month);
create index if not exists reminders_student_id_idx on public.reminders(student_id);
create index if not exists reminders_billing_month_idx on public.reminders(billing_month);

-- Row Level Security (multi-tenant)
alter table public.schools enable row level security;
alter table public.school_users enable row level security;
alter table public.students enable row level security;
alter table public.payments enable row level security;
alter table public.reminders enable row level security;

-- schools: owner + members can read. Only owner can insert/update.
drop policy if exists schools_select_own on public.schools;
create policy schools_select_own
  on public.schools
  for select
  to authenticated
  using (
    owner_user_id = auth.uid()
    or exists (
      select 1 from public.school_users su
      where su.school_id = schools.id and su.user_id = auth.uid()
    )
  );

drop policy if exists schools_insert_own on public.schools;
create policy schools_insert_own
  on public.schools
  for insert
  to authenticated
  with check (owner_user_id = auth.uid());

drop policy if exists schools_update_own on public.schools;
create policy schools_update_own
  on public.schools
  for update
  to authenticated
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

-- school_users: user can read their own mapping; can insert mapping only for schools they own (onboarding).
drop policy if exists school_users_select_self on public.school_users;
create policy school_users_select_self
  on public.school_users
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists school_users_insert_self_owner on public.school_users;
create policy school_users_insert_self_owner
  on public.school_users
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.schools s
      where s.id = school_users.school_id
        and s.owner_user_id = auth.uid()
    )
  );

-- students: only members of the school can CRUD.
drop policy if exists students_select_school on public.students;
create policy students_select_school
  on public.students
  for select
  to authenticated
  using (
    exists (
      select 1 from public.school_users su
      where su.user_id = auth.uid()
        and su.school_id = students.school_id
    )
  );

drop policy if exists students_insert_school on public.students;
create policy students_insert_school
  on public.students
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.school_users su
      where su.user_id = auth.uid()
        and su.school_id = students.school_id
    )
  );

drop policy if exists students_update_school on public.students;
create policy students_update_school
  on public.students
  for update
  to authenticated
  using (
    exists (
      select 1 from public.school_users su
      where su.user_id = auth.uid()
        and su.school_id = students.school_id
    )
  )
  with check (
    exists (
      select 1 from public.school_users su
      where su.user_id = auth.uid()
        and su.school_id = students.school_id
    )
  );

drop policy if exists students_delete_school on public.students;
create policy students_delete_school
  on public.students
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.school_users su
      where su.user_id = auth.uid()
        and su.school_id = students.school_id
    )
  );

-- payments: access is derived from the student's school_id.
drop policy if exists payments_select_school on public.payments;
create policy payments_select_school
  on public.payments
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.students st
      join public.school_users su on su.school_id = st.school_id
      where su.user_id = auth.uid()
        and st.id = payments.student_id
    )
  );

drop policy if exists payments_insert_school on public.payments;
create policy payments_insert_school
  on public.payments
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.students st
      join public.school_users su on su.school_id = st.school_id
      where su.user_id = auth.uid()
        and st.id = payments.student_id
    )
  );

-- reminders: access is derived from the student's school_id.
drop policy if exists reminders_select_school on public.reminders;
create policy reminders_select_school
  on public.reminders
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.students st
      join public.school_users su on su.school_id = st.school_id
      where su.user_id = auth.uid()
        and st.id = reminders.student_id
    )
  );

drop policy if exists reminders_insert_school on public.reminders;
create policy reminders_insert_school
  on public.reminders
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.students st
      join public.school_users su on su.school_id = st.school_id
      where su.user_id = auth.uid()
        and st.id = reminders.student_id
    )
  );

drop policy if exists reminders_delete_school on public.reminders;
create policy reminders_delete_school
  on public.reminders
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.students st
      join public.school_users su on su.school_id = st.school_id
      where su.user_id = auth.uid()
        and st.id = reminders.student_id
    )
  );
