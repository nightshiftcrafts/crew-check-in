alter table members add column if not exists token text;

update members
set token = substr(
  replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  1,
  32
)
where token is null or token = '';

create unique index if not exists members_token_uidx on members (token);
