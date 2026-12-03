-- Run once in the Supabase SQL editor.
create table if not exists signals (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  email text not null unique,
  created_at timestamptz not null default now(),
  twin_city text not null,
  twin_lat double precision,
  twin_lon double precision,
  twin_cc text,
  twin_age int not null,
  twin_sign text not null,
  twin_listens text,
  twin_joined_month int,
  twin_joined_year int,
  artists text[] not null default '{}',
  shared_count int,
  genre text,
  self_city text not null,
  self_lat double precision not null,
  self_lon double precision not null,
  self_age int not null,
  self_sign text not null,
  self_joined_month int,
  self_joined_year int
);
create index if not exists signals_lookup on signals (self_sign, self_age, twin_sign, twin_age);

create table if not exists matches (
  id uuid primary key default gen_random_uuid(),
  a_id uuid not null references signals(id) on delete cascade,
  b_id uuid not null references signals(id) on delete cascade,
  score int not null,
  a_confirmed boolean not null default false,
  b_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (a_id, b_id)
);
create index if not exists matches_b on matches (b_id);

-- No policies: only the server (service role key) can read or write.
alter table signals enable row level security;
alter table matches enable row level security;

-- Added after the first release. Safe to run again.
alter table signals add column if not exists note text;
alter table signals add column if not exists listed boolean not null default true;
create index if not exists signals_wall on signals (created_at desc) where listed;
alter table signals add column if not exists instagram text;
alter table signals add column if not exists twin_cc text;
