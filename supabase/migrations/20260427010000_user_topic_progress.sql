create table user_topic_progress (
  id bigint primary key generated always as identity,
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null,
  completed boolean default false,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(user_id, topic)
);

create index idx_user_topic_progress_user_id on user_topic_progress(user_id);
create index idx_user_topic_progress_completed on user_topic_progress(completed);

alter table user_topic_progress enable row level security;

create policy "Users can view their own progress"
  on user_topic_progress for select
  using (auth.uid() = user_id);

create policy "Users can update their own progress"
  on user_topic_progress for update
  using (auth.uid() = user_id);

create policy "Users can insert their own progress"
  on user_topic_progress for insert
  with check (auth.uid() = user_id);
