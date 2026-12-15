-- Xử lý ảnh P1 (ảnh thật chụp): máy dựng quét thư mục chụp → chọn + chỉnh ảnh → gửi bài ảnh "chờ duyệt" vào Đăng bài.
-- Kế hoạch: docs/KE-HOACH-XU-LY-ANH.md (chốt 2026-12-15).
--
-- anh_nguon = mỗi ảnh gốc máy đã xem (dấu nội dung sha1) → không làm lại dù đổi tên / chuyển chỗ.
-- dang_bai.anh_du = ảnh đã chỉnh nhưng chưa đưa vào bài (dự phòng): người duyệt bấm thêm vào bài.
--   Ảnh bỏ ra khỏi bài cũng về đây (không xóa), chỉ xóa hẳn khi hủy bài.
-- dang_bai.thu_muc = thư mục gốc trên máy (để người duyệt biết ảnh từ đâu).

alter table dang_bai add column if not exists anh_du jsonb not null default '[]';
alter table dang_bai add column if not exists thu_muc text;

create table if not exists anh_nguon (
  bam text primary key,                          -- sha1 nội dung file gốc
  loai text not null check (loai in ('anh-that', 'feedback', 'anh-mang')),
  duong text,                                    -- đường dẫn trong thư mục nguồn (lúc máy xem)
  chon boolean not null default false,           -- có được đưa vào bài không (false = máy đã xem, bỏ qua)
  dang_bai_id uuid references dang_bai(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists anh_nguon_bai on anh_nguon (dang_bai_id);

alter table anh_nguon enable row level security;
drop policy if exists "anh_nguon_doc" on anh_nguon;
create policy "anh_nguon_doc" on anh_nguon for select to authenticated using (co_quyen('dang-bai'));
-- máy dựng ghi qua cổng video-worker (service key), không cần quyền ghi cho người dùng
