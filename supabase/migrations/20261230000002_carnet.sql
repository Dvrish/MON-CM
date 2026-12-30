-- Le carnet : passages surlignés et note du CM dans la marge.
alter table public.stories
  add column highlights text[] not null default '{}' check (cardinality(highlights) <= 6 and pg_column_size(highlights) < 4000),
  add column note text not null default '' check (char_length(note) <= 160);
