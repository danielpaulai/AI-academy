-- Server-only schema. Keep it outside the schemas exposed by PostgREST.
create schema if not exists academy;
revoke all on schema academy from public;
create table if not exists academy.orders (
  order_id text primary key, email text not null, status text not null,
  access_until timestamptz, manage_url text, invoice_url text, welcomed boolean not null default false
);
create index if not exists orders_email_idx on academy.orders(email);
create table if not exists academy.deliveries (signature text primary key, received_at timestamptz default now());
create table if not exists academy.progress (
  member_id text not null, resource_id text not null, saved boolean not null default false,
  completed boolean not null default false, draft text not null default '', primary key(member_id, resource_id)
);
create table if not exists academy.sessions (
  id text primary key, title text not null, kind text not null check (kind in ('Workshop','Office hours')),
  starts_at timestamptz not null, minutes int not null check (minutes between 1 and 600),
  description text not null, host text not null, join_url text, replay_url text, tentative boolean default false
);
insert into academy.sessions(id,title,kind,starts_at,minutes,description,host,tentative) values
 ('dec-workshop','AI Academy live workshop','Workshop','2026-12-22 12:00:00+02',90,'Bring one task you repeat every week. Work through it with Danny and leave with a workflow you can try again.','Danny',false),
 ('jan-office-hours','Profile optimization clinic','Office hours','2027-01-06 12:00:00+02',90,'Bring your profile and a question about how you present your work. The topic and time are provisional.','Academy team',true)
on conflict (id) do nothing;
create table if not exists academy.lessons (
  id text primary key, title text not null, summary text not null, video_url text not null,
  minutes integer not null check(minutes between 1 and 600), sequence integer not null default 0,
  published boolean not null default false
);
