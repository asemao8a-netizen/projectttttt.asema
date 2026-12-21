# Evergreen — School Online Library

A React + Vite school library starter with Supabase authentication, PostgreSQL, storage, reservations, loans, messaging, notifications, and role-aware views.

## Important status note

The frontend and database integration are scaffolded, but this project is **not production-ready until you configure Supabase, review the SQL security policies, create staff accounts, and test the workflows**. Without Supabase credentials the app only displays a small read-only sample catalog; it does not pretend that reservations or messages have been saved.

## 1. Requirements

- Node.js 18 or newer
- A GitHub account
- A Supabase project
- (Optional) Vercel account for deployment

## 2. Run locally

```bash
npm install
cp .env.example .env
```

Open `.env` and set:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Use the Supabase **Project URL** and **anon/public key**. Never put a service-role key in a browser app or commit `.env` to GitHub.

Then run:

```bash
npm run dev
```

Open the local URL printed by Vite.

## 3. Configure Supabase

1. Create a project at https://supabase.com.
2. Open **SQL Editor**.
3. Run the contents of `supabase/schema.sql`.
4. In **Authentication → Providers**, enable Email/Password.
5. For a school demo, configure email confirmation deliberately; do not disable it on a real public system without considering account abuse.
6. Copy Project URL and anon/public key into `.env`.
7. Restart the Vite server.

The SQL creates tables, role helpers, reservation/approval/return RPC functions, RLS policies, and two storage buckets.

## 4. Create staff accounts safely

New registrations are always assigned the `student` role. Do not let users choose their own teacher/admin role in the sign-up form.

To promote a trusted account for a controlled class demonstration, first register that account, then run this statement in Supabase SQL Editor while signed in as the project owner:

```sql
update public.profiles
set role = 'teacher'
where email = 'teacher@example.com';
```

For an administrator account, use `admin` instead of `teacher`. Replace the email with the actual account. Never expose this SQL action in the public frontend.

## 5. Uploads

Book cover upload is wired to the public `book-covers` bucket. The optional digital-file bucket is private; a secure download flow and rights/permission checks should be added before enabling digital book distribution.

## 6. GitHub

Create a new empty repository, then from this folder run:

```bash
git init
git add .
git commit -m "Initial school library application"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

Do not add `.env` to GitHub. `.gitignore` excludes it.

## 7. Deploy with Vercel

1. Import the GitHub repository into https://vercel.com.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Project Settings → Environment Variables.
3. Deploy. Vercel detects Vite automatically.
4. Add the deployed domain to Supabase Authentication → URL Configuration (Site URL and allowed redirect URLs).

## 8. Current implementation notes / next work

- Book catalog, synopsis details, search, filters, login/sign-up, staff book CRUD, cover upload, reservation requests, reservation review, loan return, basic messaging, notifications, student list, and profile editing are wired in the UI.
- The reservation workflow uses database RPC functions to lock inventory rows and avoid overselling.
- Review the policies in `supabase/schema.sql` with your teacher before using real student data. In particular, decide whether teachers should see all messages or only conversations they participate in, and add a dedicated staff assignment model if needed.
- Add automated tests (for example Playwright for UI flows and SQL tests for RLS/RPC behavior) before calling the project complete.
- Add a secure private-file download route if you decide to provide full-text PDFs/EPUBs, and only upload files the school has permission to distribute.
- The current student dashboard and statistics are intentionally basic; extend them with date-aware overdue views, pagination, audit logging, and production-grade validation.
