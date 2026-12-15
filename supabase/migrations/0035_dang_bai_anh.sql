-- Đăng bài ẢNH (module Xử lý ảnh, kế hoạch docs/KE-HOACH-XU-LY-ANH.md): bài 1–10 ảnh lên Facebook / Instagram qua Buffer.
--
-- dang_bai.loai  video (như cũ) | anh
-- dang_bai.anh   danh sách ảnh theo đúng thứ tự đăng:
--   [{"p": "2026-12/ab12….jpg", "w": 1080, "h": 1350, "ten": "IMG_1076.JPG", "buffer_id": null}]
--   p = đường dẫn trong kho "dang-bai-anh"; buffer_id = ảnh đã tải lên Buffer (app tự điền khi lên lịch)
-- dang_bai.nguon thêm: anh-that / feedback / anh-mang (máy dựng tự tạo bài từ thư mục — P1 / P3 / P2)
-- Đã thử thật 2026-12-15: kho Supabase → link ký tạm → Buffer tải ảnh → bài nháp 3 ảnh FB + IG đều được.

alter table dang_bai add column if not exists loai text not null default 'video';
alter table dang_bai drop constraint if exists dang_bai_loai_check;
alter table dang_bai add constraint dang_bai_loai_check check (loai in ('video', 'anh'));
alter table dang_bai add column if not exists anh jsonb not null default '[]';

alter table dang_bai drop constraint if exists dang_bai_nguon_check;
alter table dang_bai add constraint dang_bai_nguon_check
  check (nguon in ('video', 'tay', 'anh-that', 'feedback', 'anh-mang'));

-- Kho ảnh bài đăng (riêng tư; Buffer lấy ảnh qua link ký tạm 1 giờ)
insert into storage.buckets (id, name, public) values ('dang-bai-anh', 'dang-bai-anh', false) on conflict (id) do nothing;

drop policy if exists "dang_bai_anh_doc" on storage.objects;
create policy "dang_bai_anh_doc" on storage.objects for select to authenticated
  using (bucket_id = 'dang-bai-anh' and public.co_quyen('dang-bai'));
drop policy if exists "dang_bai_anh_tai" on storage.objects;
create policy "dang_bai_anh_tai" on storage.objects for insert to authenticated
  with check (bucket_id = 'dang-bai-anh' and public.co_quyen('dang-bai'));
drop policy if exists "dang_bai_anh_xoa" on storage.objects;
create policy "dang_bai_anh_xoa" on storage.objects for delete to authenticated
  using (bucket_id = 'dang-bai-anh' and public.co_quyen('dang-bai'));
