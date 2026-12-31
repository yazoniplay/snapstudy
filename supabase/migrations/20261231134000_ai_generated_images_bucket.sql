insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ai-generated', 'ai-generated', false, 10485760, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = excluded.allowed_mime_types;
