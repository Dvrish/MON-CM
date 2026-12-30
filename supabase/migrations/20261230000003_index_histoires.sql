-- Retrouver vite les posts et questions d'une page du carnet.
create index posts_story on public.posts (story_id, user_id);
create index questions_story on public.questions (story_id, user_id);
