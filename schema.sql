-- Evergreen School Library: run this script in Supabase SQL Editor.
-- IMPORTANT: Review policies and assign staff roles only from a trusted admin process.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  role text not null default 'student' check (role in ('student','teacher','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null,
  isbn text,
  category text,
  short_description text,
  synopsis text not null,
  cover_url text,
  digital_file_path text,
  publication_year integer,
  publisher text,
  language text default 'English',
  recommended_age text,
  total_copies integer not null default 1 check (total_copies >= 0),
  available_copies integer not null default 1 check (available_copies >= 0),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint available_not_over_total check (available_copies <= total_copies)
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id),
  student_id uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending','approved','rejected','borrowed','returned','cancelled','overdue')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id)
);

create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid unique references public.reservations(id),
  book_id uuid not null references public.books(id),
  student_id uuid not null references public.profiles(id),
  borrowed_at timestamptz not null default now(),
  due_at timestamptz not null,
  returned_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id),
  recipient_id uuid not null references public.profiles(id),
  body text not null check (length(trim(body)) > 0 and length(body) <= 5000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  entity_type text,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists books_title_idx on public.books using gin (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(author,'') || ' ' || coalesce(isbn,'') || ' ' || coalesce(category,'') || ' ' || coalesce(synopsis,'')));
create index if not exists reservations_student_idx on public.reservations(student_id, created_at desc);
create index if not exists reservations_status_idx on public.reservations(status, created_at desc);
create index if not exists loans_student_idx on public.loans(student_id, due_at);
create index if not exists messages_participants_idx on public.messages(sender_id, recipient_id, created_at);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

create or replace function public.current_user_role() returns text
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email, 'student')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

-- Reservation request: lock the book row and verify stock and duplicate active requests.
create or replace function public.create_reservation(p_book_id uuid) returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_id uuid; v_available integer;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  if public.current_user_role() <> 'student' then raise exception 'Only student accounts can reserve books.'; end if;
  select available_copies into v_available from public.books where id=p_book_id for update;
  if not found then raise exception 'Book not found.'; end if;
  if v_available < 1 then raise exception 'No copies are currently available.'; end if;
  if exists(select 1 from public.reservations where book_id=p_book_id and student_id=auth.uid() and status in ('pending','approved','borrowed')) then
    raise exception 'You already have an active request for this book.';
  end if;
  insert into public.reservations(book_id,student_id,status) values(p_book_id,auth.uid(),'pending') returning id into v_id;
  insert into public.notifications(user_id,title,body)
  select id,'New reservation request','A student has requested a book.' from public.profiles where role in ('teacher','admin');
  return v_id;
end;
$$;

-- Approving creates a loan and decrements stock. Rejection does not change stock.
create or replace function public.review_reservation(p_reservation_id uuid,p_status text) returns void
language plpgsql security definer set search_path = public
as $$
declare r public.reservations%rowtype; b public.books%rowtype;
begin
  if public.current_user_role() not in ('teacher','admin') then raise exception 'Staff access required.'; end if;
  if p_status not in ('approved','rejected') then raise exception 'Invalid review status.'; end if;
  select * into r from public.reservations where id=p_reservation_id for update;
  if not found or r.status <> 'pending' then raise exception 'This request is no longer pending.'; end if;
  select * into b from public.books where id=r.book_id for update;
  if p_status='approved' then
    if b.available_copies < 1 then raise exception 'No copies are available now.'; end if;
    update public.books set available_copies=available_copies-1, updated_at=now() where id=b.id;
    update public.reservations set status='approved',reviewed_at=now(),reviewed_by=auth.uid() where id=r.id;
    insert into public.loans(reservation_id,book_id,student_id,due_at) values(r.id,r.book_id,r.student_id,now()+interval '14 days');
  else
    update public.reservations set status='rejected',reviewed_at=now(),reviewed_by=auth.uid() where id=r.id;
  end if;
  insert into public.notifications(user_id,title,body) values(r.student_id,'Reservation update', 'Your reservation has been '||p_status||'.');
end;
$$;

create or replace function public.return_loan(p_loan_id uuid) returns void
language plpgsql security definer set search_path = public
as $$
declare l public.loans%rowtype;
begin
  if public.current_user_role() not in ('teacher','admin') then raise exception 'Staff access required.'; end if;
  select * into l from public.loans where id=p_loan_id for update;
  if not found then raise exception 'Loan not found.'; end if;
  if l.returned_at is not null then raise exception 'This book has already been returned.'; end if;
  update public.loans set returned_at=now() where id=l.id;
  update public.books set available_copies=least(total_copies,available_copies+1),updated_at=now() where id=l.book_id;
  update public.reservations set status='returned' where id=l.reservation_id;
  insert into public.notifications(user_id,title,body) values(l.student_id,'Book returned','Your book return has been recorded.');
end;
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.books enable row level security;
alter table public.reservations enable row level security;
alter table public.loans enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- Public can read book metadata/synopses; only staff can change books.
create policy "Anyone can read books" on public.books for select using (true);
create policy "Staff manage books" on public.books for all using (public.current_user_role() in ('teacher','admin')) with check (public.current_user_role() in ('teacher','admin'));
create policy "Anyone can read categories" on public.categories for select using (true);
create policy "Staff manage categories" on public.categories for all using (public.current_user_role() in ('teacher','admin')) with check (public.current_user_role() in ('teacher','admin'));
create policy "Users read own profile and staff read all" on public.profiles for select using (id=auth.uid() or public.current_user_role() in ('teacher','admin'));
-- Prevent ordinary users from changing their own role. Admins can manage roles.
create or replace function public.prevent_profile_role_escalation() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.role is distinct from old.role and public.current_user_role() <> 'admin' then
    raise exception 'Only an administrator can change account roles.';
  end if;
  return new;
end;
$$;
drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role before update on public.profiles
for each row execute procedure public.prevent_profile_role_escalation();
create policy "Users update own profile" on public.profiles for update using (id=auth.uid()) with check (id=auth.uid());
create policy "Admins update any profile" on public.profiles for update using (public.current_user_role()='admin') with check (public.current_user_role()='admin');
create policy "Students read own reservations and staff read all" on public.reservations for select using (student_id=auth.uid() or public.current_user_role() in ('teacher','admin'));
create policy "Students create own reservation rows only" on public.reservations for insert with check (student_id=auth.uid() and public.current_user_role()='student');
create policy "Students and staff read loans" on public.loans for select using (student_id=auth.uid() or public.current_user_role() in ('teacher','admin'));
create policy "Participants and staff read messages" on public.messages for select using (sender_id=auth.uid() or recipient_id=auth.uid() or public.current_user_role() in ('teacher','admin'));
create policy "Users send messages as themselves" on public.messages for insert with check (sender_id=auth.uid());
create policy "Recipients mark messages read" on public.messages for update using (recipient_id=auth.uid()) with check (recipient_id=auth.uid());
create policy "Users read own notifications" on public.notifications for select using (user_id=auth.uid());
create policy "Users update own notifications" on public.notifications for update using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "Staff read activity logs" on public.activity_logs for select using (public.current_user_role() in ('teacher','admin'));

-- Storage buckets. Book covers are public; digital files are private.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('book-covers','book-covers',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('book-files','book-files',false,20971520,array['application/pdf','application/epub+zip'])
on conflict (id) do nothing;
create policy "Public can view covers" on storage.objects for select using (bucket_id='book-covers');
create policy "Staff upload covers" on storage.objects for insert with check (bucket_id='book-covers' and public.current_user_role() in ('teacher','admin'));
create policy "Staff update covers" on storage.objects for update using (bucket_id='book-covers' and public.current_user_role() in ('teacher','admin'));
create policy "Staff delete covers" on storage.objects for delete using (bucket_id='book-covers' and public.current_user_role() in ('teacher','admin'));
create policy "Staff manage digital book files" on storage.objects for all using (bucket_id='book-files' and public.current_user_role() in ('teacher','admin')) with check (bucket_id='book-files' and public.current_user_role() in ('teacher','admin'));

grant execute on function public.create_reservation(uuid) to authenticated;
grant execute on function public.review_reservation(uuid,text) to authenticated;
grant execute on function public.return_loan(uuid) to authenticated;
