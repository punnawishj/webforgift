-- รันใน Supabase > SQL Editor (สร้างของใหม่เท่านั้น ไม่แตะตารางเดิม)
create table if not exists public.surprise_sites (
  id text primary key,
  data jsonb not null,
  trans_ref text not null unique,
  amount numeric not null,
  created_at timestamptz not null default now()
);
alter table public.surprise_sites enable row level security; -- เข้าถึงได้เฉพาะเซิร์ฟเวอร์

-- หลังบ้าน: ลิงก์โซเชียล โปรโมชั่น และตัวนับการล็อกอินผิด (เข้าถึงได้เฉพาะเซิร์ฟเวอร์)
create table if not exists public.shop_settings (key text primary key, value jsonb not null);
alter table public.shop_settings enable row level security;
create table if not exists public.shop_login_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  created_at timestamptz not null default now()
);
alter table public.shop_login_attempts enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('surprise', 'surprise', true, 20971520, array['image/jpeg', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/wav'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
