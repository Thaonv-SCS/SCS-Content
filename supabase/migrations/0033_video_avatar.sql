-- A5: video phong cách AVATAR trong Video editor (chủ shop chốt 2026-12-09).
--   * Người nói = avatar HeyGen của chủ shop; cảnh trám quay thật trong Footage\<thư mục>\Canh tram → CẦN footage
--     (video giao cho máy đang chứa thư mục đó, như video Cơ bản).
--   * Loại video máy tự báo theo thong-so.json ("loai": "avatar"); database ghi vào video_jobs.loai.
--   * nguon: {"loai_loi": "du-an"|"kich-ban"|"y-tuong", "noi_dung": "...", "kieu_chu": "hop"|"chay"|"khong", "san_pham": "..."}.
--   * Cổng duyệt dùng lại các bước sẵn có:
--       cho-duyet-dan-y = CỔNG 1 kế hoạch đoạn. Duyệt = bắt đầu tốn tiền HeyGen → CHỈ ADMIN duyệt được.
--                         Ghi chú duyệt là JSON {"sua": {đoạn: {look, loai, loi}}, "ghi_chu": "...", "dong_y_tien": bool}.
--                         Duyệt → canh-tram-xong (máy làm giọng + người nói + bộ não xem cảnh trám + làm thẻ).
--       cho-duyet-the   = duyệt thẻ đồ họa (như Cơ bản)        cho-xem-nhap = bản nháp (như Cơ bản)
--   * Bản nháp → "Sửa lời / look": quay về cổng 1 (video_avatar_ve_cong_1).
-- Không cần deploy lại Edge Function.

do $$ begin
  alter table video_jobs drop constraint if exists video_jobs_loai;
  alter table video_jobs add constraint video_jobs_loai check (loai in ('footage', 'do-hoa', 'avatar'));
end $$;

-- Ghi loại video theo phong cách máy báo: thêm 'avatar' (video avatar vẫn bắt buộc có footage)
create or replace function public.video_giao_may() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  new.footage := nullif(btrim(coalesce(new.footage, '')), '');
  if new.footage is not null and not video_footage_duoc(new.footage) then
    raise exception 'Tài khoản này không được dùng footage "%"', new.footage;
  end if;
  if new.worker_id is not null and (is_admin() or video_la_sql_editor())
     and exists (select 1 from video_workers where id = new.worker_id and trang_thai = 'hoat-dong') then
    null;
  else
    new.worker_id := video_tim_may(new.footage, new.phong_cach);
  end if;
  if new.worker_id is null then
    if new.footage is null then
      raise exception 'Không máy dựng nào (đang nhận việc) có phong cách "%"', new.phong_cach;
    end if;
    if exists (select 1 from video_workers where dang_nhan_viec and trang_thai = 'hoat-dong' and footage ? new.footage) then
      raise exception 'Máy chứa footage "%" không có phong cách "%"', new.footage, new.phong_cach;
    end if;
    raise exception 'Không máy dựng nào (đang nhận việc) có thư mục footage "%"', new.footage;
  end if;
  new.loai := coalesce((select p->>'loai' from video_workers w cross join lateral jsonb_array_elements(w.phong_cach) p
                        where w.id = new.worker_id and p->>'ten' = new.phong_cach and p->>'loai' in ('do-hoa', 'avatar') limit 1),
                       'footage');
  if new.footage is null and new.loai <> 'do-hoa' then
    raise exception 'Phong cách "%" cần thư mục footage (có Canh tram): chọn thư mục footage', new.phong_cach;
  end if;
  new.trang_thai := case when new.trang_thai = 'cho-tai-len' then 'cho-tai-len' else 'moi' end;
  return new;
end $$;

-- Cổng 1: video Avatar → chỉ admin duyệt (bắt đầu tốn tiền HeyGen), duyệt xong máy làm giọng + người nói luôn
create or replace function public.video_duyet_dan_y(p_job uuid, p_ghi_chu text) returns void
  language plpgsql security definer set search_path = public as $$
declare l text;
begin
  if not video_co_quyen('lam') then raise exception 'Không có quyền'; end if;
  select loai into l from video_jobs where id = p_job;
  if l = 'avatar' and not (is_admin() or video_la_sql_editor()) then
    raise exception 'Video Avatar: chỉ admin duyệt kế hoạch đoạn (bước này bắt đầu tốn tiền HeyGen)';
  end if;
  perform video_chuyen(p_job, '{cho-duyet-dan-y}',
    case when l in ('do-hoa', 'avatar') then 'canh-tram-xong' else 'cho-canh-tram' end,
    'duyet', jsonb_build_object('buoc', 'dan-y', 'ghi_chu', p_ghi_chu));
end $$;

-- Bản nháp video Avatar → quay về cổng 1 để sửa lời / đổi look (duyệt lại: chỉ đoạn đổi mới tốn tiền HeyGen)
create or replace function public.video_avatar_ve_cong_1(p_job uuid, p_ly_do text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not video_co_quyen('lam') then raise exception 'Không có quyền'; end if;
  if (select loai from video_jobs where id = p_job) is distinct from 'avatar' then
    raise exception 'Chỉ video Avatar mới quay về cổng 1 được';
  end if;
  perform video_chuyen(p_job, '{cho-xem-nhap,loi}', 'cho-duyet-dan-y', 'thong-bao',
    jsonb_build_object('admin_dat', 've-cong-1', 'ly_do', coalesce(nullif(p_ly_do, ''), 'Sửa lời / look ở cổng 1')));
  update video_jobs set thong_bao = 'Chờ duyệt kế hoạch đoạn (cổng 1) — sửa lời / look' where id = p_job;
end $$;

do $$
declare f text;
begin
  foreach f in array array['video_duyet_dan_y(uuid,text)', 'video_avatar_ve_cong_1(uuid,text)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
