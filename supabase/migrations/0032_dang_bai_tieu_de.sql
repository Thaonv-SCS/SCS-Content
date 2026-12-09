-- Đăng bài: tiêu đề video tự nhập (Facebook hiện ở thư viện video / tab Video của trang).
-- Để trống thì app tự lấy câu đầu caption như trước (chủ shop chốt 2026-12-09: tự lấy hay bị cụt).
alter table dang_bai add column if not exists tieu_de text;
