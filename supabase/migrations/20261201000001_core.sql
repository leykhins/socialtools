-- socialtools phase 1 schema: workspaces > clients > projects > posts > slides,
-- plus the client's brand kit, fonts and asset library.

create extension if not exists pgcrypto;

-- Workspaces (the agency) -------------------------------------------------

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create or replace function public.is_workspace_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = (select auth.uid())
  );
$$;

-- Clients ------------------------------------------------------------------

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  slug text not null,
  notes text,
  created_at timestamptz not null default now(),
  unique (workspace_id, slug)
);
create index on public.clients (workspace_id);

create or replace function public.can_access_client(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.clients c
    join public.workspace_members m on m.workspace_id = c.workspace_id
    where c.id = cid and m.user_id = (select auth.uid())
  );
$$;

-- Assets (images and logos in Storage) -------------------------------------

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  kind text not null default 'image' check (kind in ('image', 'logo')),
  name text not null,
  path text not null,
  mime text,
  width int,
  height int,
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.assets (client_id, created_at desc);

-- Brand kit (one per client) -----------------------------------------------

create table public.brand_kits (
  client_id uuid primary key references public.clients (id) on delete cascade,
  -- [{ id, name, hex, role: 'primary' | 'secondary' | 'accent' | 'neutral' | 'text' }]
  colors jsonb not null default '[]',
  -- [{ id, name, kind: 'linear' | 'radial', angle, stops: [{ color, at }] }]
  gradients jsonb not null default '[]',
  -- { family, source, weight }
  heading_font jsonb not null default '{"family": "Inter", "source": "fontsource", "weight": 700}',
  body_font jsonb not null default '{"family": "Inter", "source": "fontsource", "weight": 400}',
  logo_light_id uuid references public.assets (id) on delete set null,
  logo_dark_id uuid references public.assets (id) on delete set null,
  handle text,
  website text,
  cta_text text,
  updated_at timestamptz not null default now()
);

-- Fonts available to a client ----------------------------------------------

create table public.fonts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  family text not null,
  source text not null check (source in ('fontsource', 'fontshare', 'upload')),
  category text,
  weights int[] not null default '{400}',
  -- For uploads: { "400": "client-id/fonts/file.woff2", "700": ... }
  files jsonb not null default '{}',
  -- Fontsource / Fontshare identifier
  external_id text,
  created_at timestamptz not null default now(),
  unique (client_id, family)
);

-- Projects (campaigns / content series) ------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  name text not null,
  description text,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now()
);
create index on public.projects (client_id);

-- Posts and slides ---------------------------------------------------------

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  title text not null default 'Untitled post',
  format text not null default 'carousel' check (format in ('carousel', 'single')),
  size text not null default 'portrait' check (size in ('portrait', 'square', 'story', 'landscape')),
  caption text not null default '',
  status text not null default 'draft' check (status in ('draft', 'ready', 'exported')),
  -- Post-wide look: { background, headingFont, bodyFont, textColor, accentColor, showFooter, showPageNumbers }
  theme jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.posts (project_id, updated_at desc);
create index on public.posts (client_id, updated_at desc);

create table public.slides (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  position int not null default 0,
  template text not null default 'statement',
  -- Template fields: { kicker, title, body, items[], quote, author, stat, imageId, ... }
  content jsonb not null default '{}',
  -- Per-slide overrides of the post theme: { background, align, ... }
  style jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.slides (post_id, position);

-- Keep posts.client_id in step with its project.
create or replace function public.posts_set_client()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select p.client_id into new.client_id from public.projects p where p.id = new.project_id;
  new.updated_at := now();
  return new;
end;
$$;
create trigger posts_set_client before insert or update on public.posts
  for each row execute function public.posts_set_client();

create or replace function public.touch_brand_kit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger brand_kits_touch before update on public.brand_kits
  for each row execute function public.touch_brand_kit();

-- New clients get an empty brand kit.
create or replace function public.clients_create_kit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.brand_kits (client_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
create trigger clients_create_kit after insert on public.clients
  for each row execute function public.clients_create_kit();

-- New users get their own workspace.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ws uuid;
begin
  insert into public.workspaces (name, created_by) values ('My studio', new.id) returning id into ws;
  insert into public.workspace_members (workspace_id, user_id, role) values (ws, new.id, 'owner');
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row-level security -------------------------------------------------------

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.clients enable row level security;
alter table public.assets enable row level security;
alter table public.brand_kits enable row level security;
alter table public.fonts enable row level security;
alter table public.projects enable row level security;
alter table public.posts enable row level security;
alter table public.slides enable row level security;

create policy "members read workspace" on public.workspaces
  for select to authenticated using (public.is_workspace_member(id));
create policy "members rename workspace" on public.workspaces
  for update to authenticated using (public.is_workspace_member(id));

create policy "members read membership" on public.workspace_members
  for select to authenticated using (public.is_workspace_member(workspace_id));

create policy "members manage clients" on public.clients
  for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy "members manage assets" on public.assets
  for all to authenticated
  using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

create policy "members manage brand kits" on public.brand_kits
  for all to authenticated
  using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

create policy "members manage fonts" on public.fonts
  for all to authenticated
  using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

create policy "members manage projects" on public.projects
  for all to authenticated
  using (public.can_access_client(client_id)) with check (public.can_access_client(client_id));

create policy "members manage posts" on public.posts
  for all to authenticated
  using (public.can_access_client(client_id))
  with check (exists (
    select 1 from public.projects p where p.id = project_id and public.can_access_client(p.client_id)
  ));

create policy "members manage slides" on public.slides
  for all to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and public.can_access_client(p.client_id)))
  with check (exists (select 1 from public.posts p where p.id = post_id and public.can_access_client(p.client_id)));

-- Storage: one public bucket for brand files, organised as <client_id>/<kind>/<file>.
-- Public read keeps export capture simple (no signed-URL CORS); writes are members only.

insert into storage.buckets (id, name, public, file_size_limit)
values ('brand', 'brand', true, 52428800)
on conflict (id) do nothing;

create policy "members upload brand files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'brand' and public.can_access_client(((storage.foldername(name))[1])::uuid));

create policy "members update brand files" on storage.objects
  for update to authenticated
  using (bucket_id = 'brand' and public.can_access_client(((storage.foldername(name))[1])::uuid));

create policy "members delete brand files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'brand' and public.can_access_client(((storage.foldername(name))[1])::uuid));
