-- Alter push_notification_config to add warning_minutes column to support dynamic countdown thresholds
alter table public.push_notification_config 
add column if not exists warning_minutes jsonb not null default '[10, 30]'::jsonb;
