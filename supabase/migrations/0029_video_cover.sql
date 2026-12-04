-- Cover video: góp ý bản nháp gửi kèm góp ý cover riêng (máy chỉ làm lại cover nếu chỉ góp ý cover).
-- Hàm 3 tham số mới; hàm 2 tham số cũ giữ nguyên (app cũ vẫn chạy).
create or replace function public.video_gop_y(p_job uuid, p_gop_y text, p_gop_y_cover text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not video_co_quyen('duyet') then raise exception 'Không có quyền'; end if;
  if coalesce(btrim(p_gop_y), '') = '' and coalesce(btrim(p_gop_y_cover), '') = '' then
    raise exception 'Chưa ghi góp ý';
  end if;
  perform video_chuyen(p_job, '{cho-xem-nhap}', 'gop-y', 'gop-y',
                       jsonb_build_object('gop_y', coalesce(p_gop_y, ''), 'gop_y_cover', coalesce(p_gop_y_cover, '')));
end $$;

revoke execute on function public.video_gop_y(uuid,text,text) from public, anon;
grant execute on function public.video_gop_y(uuid,text,text) to authenticated, service_role;
