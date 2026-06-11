-- Create push_notification_config table to store global settings
create table if not exists public.push_notification_config (
  id text primary key default 'global',
  mode text not null default 'live', -- 'live' or 'test'
  blocked_user_ids jsonb not null default '[]'::jsonb, -- Array of user UUIDs
  test_user_ids jsonb not null default '[]'::jsonb, -- Array of user UUIDs
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table public.push_notification_config enable row level security;

-- Allow authenticated and anon users to select config
create policy "Anyone can view push notification config"
  on public.push_notification_config
  for select
  using (auth.role() = 'authenticated' or auth.role() = 'anon');

-- Allow authenticated users to insert/update config
create policy "Managers can insert config"
  on public.push_notification_config
  for insert
  with check (auth.role() = 'authenticated');

create policy "Managers can update config"
  on public.push_notification_config
  for update
  using (auth.role() = 'authenticated');

-- Insert the default global row
insert into public.push_notification_config (id, mode, blocked_user_ids, test_user_ids)
values ('global', 'live', '[]'::jsonb, '[]'::jsonb)
on conflict (id) do nothing;

-- Enable Supabase Realtime for configuration changes
alter publication supabase_realtime add table public.push_notification_config;
