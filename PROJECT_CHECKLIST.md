# Project checklist

## Setup
- [ ] Create Supabase project
- [ ] Run `supabase/schema.sql`
- [ ] Add Supabase URL and anon key to local `.env`
- [ ] Register student test account
- [ ] Promote a trusted account to teacher in Supabase SQL Editor
- [ ] Verify RLS with student and teacher accounts

## Core library
- [ ] Add a book as teacher
- [ ] Upload a cover image
- [ ] Add synopsis and verify it is visible before login
- [ ] Search by title, author, ISBN, and category
- [ ] Filter by category and availability
- [ ] Edit and delete a book

## Reservations and loans
- [ ] Submit a reservation as a student
- [ ] Verify teacher sees the pending request
- [ ] Approve request and verify available copies decrease
- [ ] Verify a loan and due date are created
- [ ] Return the loan and verify available copies increase
- [ ] Test two simultaneous requests for the last copy
- [ ] Test duplicate active reservation rejection

## Communication
- [ ] Send a student-to-teacher message
- [ ] Send a teacher-to-student message
- [ ] Verify only authorized users can read messages
- [ ] Verify notifications and mark-as-read behavior

## Final
- [ ] Test mobile layout
- [ ] Test invalid inputs and error states
- [ ] Test refresh and re-login persistence
- [ ] Review Supabase RLS policies
- [ ] Push to GitHub without `.env`
- [ ] Deploy to Vercel and test the deployed URL
