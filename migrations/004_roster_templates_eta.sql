alter table members add column if not exists eta text not null default '';

create table if not exists crew_roster (
  id text primary key,
  name text not null,
  role text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists crew_roster_name_uidx on crew_roster (lower(name));

create table if not exists callout_templates (
  id text primary key,
  name text not null,
  job_name text not null,
  call_time text not null,
  location text not null,
  notes text not null default '',
  crew_json text not null default '[]',
  created_at timestamptz not null default now()
);

insert into crew_roster (id, name, role, phone)
select 'r-' || id, name, coalesce(role, ''), coalesce(phone, '')
from members
where callout_id = 'ces2027'
on conflict (id) do nothing;
