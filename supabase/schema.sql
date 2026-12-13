-- ============================================================
-- 🎄 璀璨圣诞树 · 两人共享相册 Supabase 初始化脚本
-- 使用方法：全选复制本文件，粘贴到 Supabase -> SQL Editor -> Run
-- ============================================================

-- 1. 创建照片记录表
create table if not exists public.tree_photos (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null,
  photo_url text not null,
  created_at timestamptz not null default now()
);

alter table public.tree_photos enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, delete on public.tree_photos to anon, authenticated;

-- 允许拿到链接的双方自由查看、上传和删除照片
drop policy if exists "Allow shared select photos" on public.tree_photos;
create policy "Allow shared select photos"
  on public.tree_photos
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow shared insert photos" on public.tree_photos;
create policy "Allow shared insert photos"
  on public.tree_photos
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow shared delete photos" on public.tree_photos;
create policy "Allow shared delete photos"
  on public.tree_photos
  for delete
  to anon, authenticated
  using (true);

-- 2. 创建图片存储桶（christmas-photos）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'christmas-photos',
  'christmas-photos',
  true,
  12582912,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = true,
    file_size_limit = 12582912;

-- 允许上传和删除存储桶里的照片
drop policy if exists "Allow upload christmas photos" on storage.objects;
create policy "Allow upload christmas photos"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'christmas-photos');

drop policy if exists "Allow delete christmas photos" on storage.objects;
create policy "Allow delete christmas photos"
  on storage.objects
  for delete
  to anon, authenticated
  using (bucket_id = 'christmas-photos');
