-- The photo library (project.md §6.27). The team uploads photos once into a
-- private bucket and picks one for a page or an item later. Picking copies
-- the photo into public-media, so a photo is public only once it is used:
-- photos of beneficiaries never reach the browser until someone chooses them.
-- Additive only: a new bucket and a new table.
--
-- Storage keys are made by the server (`<uuid>.jpg|png`, the thumbnail at
-- `thumbs/<uuid>.jpg`), never by a client. The bucket's limits match
-- UPLOAD_TARGET_RULES.library in packages/shared.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('library', 'library', false, 10485760, array['image/jpeg', 'image/png']);

create table public.library_photos (
  id uuid primary key default gen_random_uuid(),
  storage_key text not null unique
    check (storage_key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png)$'),
  mime text not null check (mime in ('image/jpeg', 'image/png')),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  file_name text not null check (char_length(file_name) between 1 and 255),
  album text check (char_length(album) between 1 and 200),
  uploaded_by text references public.profiles (clerk_user_id) on delete set null,
  created_at timestamptz not null default now()
);

create index library_photos_album_created_idx on public.library_photos (album, created_at desc);

-- RLS: the team with content.manage reads the list through the user client.
-- Writes go through the service client after the route's permission check.
-- No client ever reads a storage key (§9).
alter table public.library_photos enable row level security;

revoke all on table public.library_photos from anon, authenticated;
grant select (id, mime, size_bytes, file_name, album, created_at)
  on table public.library_photos to authenticated;

create policy library_photos_select on public.library_photos
  for select to authenticated
  using ((select public.has_permission('content.manage')));
