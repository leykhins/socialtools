-- Phase 3: connected social accounts and their numbers.
-- Each client can connect LinkedIn Pages, Facebook Pages and Instagram accounts.
-- Tokens live in connection_secrets, encrypted by the app, and only the server (secret key) can read them.

create table public.social_connections (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  platform text not null check (platform in ('linkedin', 'facebook', 'instagram')),
  external_id text not null,
  name text not null,
  handle text,
  avatar_url text,
  method text not null default 'oauth' check (method in ('oauth', 'token')),
  status text not null default 'active' check (status in ('active', 'error', 'expired')),
  last_synced_at timestamptz,
  last_error text,
  token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (client_id, platform, external_id)
);
create index social_connections_client_idx on public.social_connections (client_id);

create table public.connection_secrets (
  connection_id uuid primary key references public.social_connections (id) on delete cascade,
  access_token text not null,
  refresh_token text,
  updated_at timestamptz not null default now()
);

-- One row per account per day. Followers is the total at the end of the day.
create table public.account_metrics (
  connection_id uuid not null references public.social_connections (id) on delete cascade,
  day date not null,
  followers integer,
  follower_gain integer,
  impressions integer,
  reach integer,
  engagements integer,
  profile_views integer,
  primary key (connection_id, day)
);

-- Recent posts on each account, with lifetime numbers as of the last sync.
create table public.post_metrics (
  connection_id uuid not null references public.social_connections (id) on delete cascade,
  external_id text not null,
  published_at timestamptz not null,
  text text,
  permalink text,
  image_url text,
  media_type text,
  impressions integer,
  reach integer,
  engagements integer,
  reactions integer,
  comments integer,
  shares integer,
  clicks integer,
  synced_at timestamptz not null default now(),
  primary key (connection_id, external_id)
);
create index post_metrics_published_idx on public.post_metrics (connection_id, published_at desc);

alter table public.social_connections enable row level security;
alter table public.connection_secrets enable row level security;
alter table public.account_metrics enable row level security;
alter table public.post_metrics enable row level security;

-- Members can see and remove a client's connections. Adding and syncing go through the server,
-- which holds the tokens. connection_secrets has no policies, so only the secret key reaches it.
create policy "members read connections" on public.social_connections
  for select to authenticated using (public.can_access_client(client_id));
create policy "members remove connections" on public.social_connections
  for delete to authenticated using (public.can_access_client(client_id));

create policy "members read account metrics" on public.account_metrics
  for select to authenticated using (
    exists (select 1 from public.social_connections c where c.id = connection_id and public.can_access_client(c.client_id))
  );
create policy "members read post metrics" on public.post_metrics
  for select to authenticated using (
    exists (select 1 from public.social_connections c where c.id = connection_id and public.can_access_client(c.client_id))
  );
