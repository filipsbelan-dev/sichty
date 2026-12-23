create table if not exists shift_times (
 code text references types(id) on delete cascade, weekday integer check(weekday between 1 and 7),
 starts text not null, ends text not null, primary key(code,weekday)
);
create table if not exists template_slots (
 template text references templates(id) on delete cascade, ordinal integer not null,
 code text not null references types(id), primary key(template,ordinal)
);
create table if not exists positions (
 version text check(version in ('draft','live')), slot text, service_day text not null,
 code text not null references types(id), starts bigint not null, ends bigint not null check(ends>starts),
 locked integer check(locked in (0,1)), primary key(version,slot)
);
create index if not exists calendar_day on positions(service_day,version);
create table if not exists assignments (
 version text, slot text, driver text not null references drivers(id), car text references cars(id),
 phone text check(phone in ('h','v')), primary key(version,slot),
 foreign key(version,slot) references positions(version,slot) on delete cascade
);
create index if not exists driver_assignments on assignments(driver,version);
create table if not exists time_off (
 id text primary key references leave(id) on delete cascade, driver text not null references drivers(id),
 starts text not null, ends text not null check(ends>=starts)
);
create index if not exists driver_time_off on time_off(driver,starts,ends);
create table if not exists weekly (
 id text primary key references avail(id) on delete cascade, driver text not null references drivers(id),
 service_day text not null, confirmed integer check(confirmed in (0,1)), unique(driver,service_day)
);
