-- Đăng bài: bớt lượt gọi Buffer (18/12/2026 hết 3.000 lượt / 30 ngày của gói miễn phí).
-- Hàng chờ 2 giờ / lần lưu sẵn vào settings:
--   dang_bai_buffer_bai  = bài trên Buffer 4 tuần qua + 8 ngày tới (cả bài đăng tay), làm mới 4 giờ / lần ban ngày
--   dang_bai_buffer_kenh = mã tổ chức + mã kênh Buffer (7 ngày hỏi lại 1 lần)
-- Trang Đăng bài đọc bản lưu thay vì gọi Buffer mỗi lần mở. Nhân viên không đọc bảng settings → đọc qua hàm này.
create or replace function public.dang_bai_buffer(k text) returns jsonb
  language sql stable security definer set search_path = public
  as $$ select case when co_quyen('dang-bai') and k in ('dang_bai_buffer_bai', 'dang_bai_buffer_kenh')
                    then (select value from settings where key = k) end $$;
grant execute on function public.dang_bai_buffer(text) to authenticated;
