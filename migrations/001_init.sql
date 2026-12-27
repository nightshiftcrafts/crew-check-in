create table if not exists callouts (
  id text primary key,
  job_name text not null,
  call_time text not null,
  location text not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists members (
  id text primary key,
  callout_id text not null references callouts (id),
  name text not null,
  status text not null default 'pending',
  note text not null default '',
  replied_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists members_callout_id_idx on members (callout_id);

insert into callouts (id, job_name, call_time, location, notes)
values (
  'ces2027',
  'CES 2027 — Floor Setup',
  'Tue Jan 6, 2027 · 6:00 AM',
  'Las Vegas Convention Center — North Hall',
  'Load-in. Closed-toe shoes. Check in at the crew door.'
)
on conflict (id) do nothing;

insert into members (id, callout_id, name, status)
values
  ('m-maria', 'ces2027', 'Maria Santos', 'pending'),
  ('m-james', 'ces2027', 'James Chen', 'pending'),
  ('m-luis', 'ces2027', 'Luis Ortega', 'pending'),
  ('m-priya', 'ces2027', 'Priya Shah', 'pending'),
  ('m-devon', 'ces2027', 'Devon Brooks', 'pending')
on conflict (id) do nothing;
