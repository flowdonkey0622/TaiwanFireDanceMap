alter table public.events
  add column if not exists end_date date;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'events_end_date_not_before_event_date'
      and conrelid = 'public.events'::regclass
  ) then
    alter table public.events
      add constraint events_end_date_not_before_event_date
      check (end_date is null or end_date >= event_date);
  end if;
end $$;
