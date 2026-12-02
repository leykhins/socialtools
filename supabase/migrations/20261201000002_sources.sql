-- Phase 2: saved content a client's posts can be generated from, and the client's tone of voice.

alter table public.brand_kits
  add column voice text,
  add column audience text;

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  kind text not null check (kind in ('url', 'text', 'file')),
  title text not null,
  url text,
  file_name text,
  -- Extracted plain text, capped at import time.
  body text not null,
  word_count int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.sources (client_id, created_at desc);

alter table public.sources enable row level security;
create policy "members manage sources" on public.sources
  for all to authenticated
  using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

-- Which source a post was generated from, if any.
alter table public.posts add column source_id uuid references public.sources (id) on delete set null;
