-- Đăng bài: đánh dấu caption do AI viết (nút "Viết caption bằng AI").
-- Chủ shop chốt 2026-12-11: caption TỰ VIẾT thì bỏ bước duyệt — bấm 1 nút là lên lịch đúng giờ đã chọn;
-- caption AI viết thì vẫn phải duyệt (đọc lại) rồi mới lên lịch.
alter table dang_bai add column if not exists caption_ai boolean not null default false;
