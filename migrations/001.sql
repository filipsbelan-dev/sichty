create table if not exists identities (id text primary key, tag text unique not null, digest text not null);
create table if not exists sessions (token text primary key, actor text references identities(id) on delete cascade, expires bigint not null);
create table if not exists attempts (ip text, at bigint);
create index if not exists attempt_time on attempts(at);
create table if not exists history (rev integer primary key, actor text not null, at text not null, action text not null, reason text, delta text not null);
create table if not exists proposals (id text primary key,rev integer, data text);
create table if not exists subscriptions (actor text references identities(id) on delete cascade, endpoint text primary key, data text);
