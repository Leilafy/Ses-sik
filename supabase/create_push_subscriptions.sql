-- Create push_subscriptions table to store PWA browser endpoints
create table if not exists public.push_subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  subscription jsonb not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, subscription)
);

-- Enable Row Level Security (RLS)
alter table public.push_subscriptions enable row level security;

-- Create secure policies for push_subscriptions
create policy "Users and anon agent can view push subscriptions"
  on public.push_subscriptions
  for select
  using (auth.uid() = user_id or auth.role() = 'anon');

create policy "Users can insert their own push subscriptions"
  on public.push_subscriptions
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own push subscriptions"
  on public.push_subscriptions
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users and anon agent can delete push subscriptions"
  on public.push_subscriptions
  for delete
  using (auth.uid() = user_id or auth.role() = 'anon');

-- Create push_notifications_queue table to queue background push messages
create table if not exists public.push_notifications_queue (
  id uuid default gen_random_uuid() primary key,
  target_user_id text not null, -- 'all' or a specific user uuid
  title text not null,
  body text not null,
  type text not null default 'default',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS for push_notifications_queue
alter table public.push_notifications_queue enable row level security;

-- Allow authenticated users to queue notifications
create policy "Authenticated users can insert notifications to queue"
  on public.push_notifications_queue
  for insert
  with check (auth.role() = 'authenticated');

-- Allow authenticated and anon (agent) to view the queue
create policy "Authenticated and anon can view notifications queue"
  on public.push_notifications_queue
  for select
  using (auth.role() = 'authenticated' or auth.role() = 'anon');

-- Allow authenticated and anon (agent) to delete from queue
create policy "Authenticated and anon can delete from queue"
  on public.push_notifications_queue
  for delete
  using (auth.role() = 'authenticated' or auth.role() = 'anon');

-- Enable Supabase Realtime for these tables so the Node.js agent receives changes
alter publication supabase_realtime add table public.push_subscriptions;
alter publication supabase_realtime add table public.push_notifications_queue;
