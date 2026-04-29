-- Run this in Supabase SQL Editor

-- Problems table
create table problems (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users(id) on delete cascade not null,
  name        text not null,
  topic       text not null,
  difficulty  text check (difficulty in ('easy','medium','hard')) not null,
  status      text check (status in ('solved','unsolved','revision')) not null,
  platform    text not null default 'Other',
  time_mins   integer,
  created_at  timestamptz default now()
);

-- Row Level Security: users can only see/edit their own rows
alter table problems enable row level security;

create policy "Users see own problems"
  on problems for select using (auth.uid() = user_id);

create policy "Users insert own problems"
  on problems for insert with check (auth.uid() = user_id);

create policy "Users delete own problems"
  on problems for delete using (auth.uid() = user_id);
