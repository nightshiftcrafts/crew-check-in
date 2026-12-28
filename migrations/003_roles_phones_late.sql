alter table members add column if not exists role text not null default '';
alter table members add column if not exists phone text not null default '';

update members set role = 'Crew Chief', phone = '555-0101' where id = 'm-maria' and role = '';
update members set role = 'Stagehand', phone = '555-0102' where id = 'm-james' and role = '';
update members set role = 'Rigger', phone = '555-0103' where id = 'm-luis' and role = '';
update members set role = 'Electrician', phone = '555-0104' where id = 'm-priya' and role = '';
update members set role = 'Stagehand', phone = '555-0105' where id = 'm-devon' and role = '';
