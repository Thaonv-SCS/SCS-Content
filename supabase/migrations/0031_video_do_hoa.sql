-- Đ3: video phong cách ĐỒ HỌA trong Video editor (chủ shop chốt 2026-12-07).
--   * Video đồ họa KHÔNG cần footage: thư mục Footage\ chỉ là "thư mục chuẩn bị sẵn" (ảnh giày thật, file ghi âm,
--     kich-ban.txt) và không bắt buộc. Không chọn thư mục → giao cho máy nào có phong cách đó + đang nhận việc.
--   * Loại video (footage / do-hoa) máy tự báo theo thong-so.json của phong cách; database tự ghi vào video_jobs.loai.
--   * nguon: lời đọc lấy từ đâu ({"loai_loi": "du-an"|"kich-ban"|"y-tuong"|"file", "noi_dung": "..."}).
--   * Tải file lên từ app: việc tạo ở trạng thái "cho-tai-len" (máy chưa nhận), tải xong app bấm "bắt đầu" → "moi".
--   * 3 cổng duyệt dùng lại các bước sẵn có:
--       cho-duyet-dan-y = duyệt KẾ HOẠCH CẢNH (duyệt → máy làm giọng + hình, bỏ bước cảnh trám)
--       cho-duyet-the   = duyệt HÌNH MỚI (vẽ lại theo góp ý từng hình, hoặc duyệt → dựng)
--       cho-xem-nhap    = bản nháp (như cũ)
-- File tải lên đi chung đường cảnh trám (<id việc>/canh-tram/) → KHÔNG cần deploy lại Edge Function.

alter table video_jobs alter column footage drop not null;
alter table video_jobs add column if not exists loai text not null default 'footage';
alter table video_jobs add column if not exists nguon jsonb;
do $$ begin
  alter table video_jobs add constraint video_jobs_loai check (loai in ('footage', 'do-hoa'));
exception when duplicate_object then null; end $$;

-- Người làm được tạo việc ở trạng thái "chờ tải file lên"
drop policy if exists "tao" on video_jobs;
create policy "tao" on video_jobs for insert to authenticated
  with check (video_co_quyen('lam') and trang_thai in ('moi', 'cho-tai-len'));

-- Máy phù hợp: không có footage thì chỉ cần phong cách
create or replace function public.video_tim_may(p_footage text, p_phong_cach text) returns uuid
  language sql stable security definer set search_path = public as $$
  select w.id from video_workers w
  where w.dang_nhan_viec and w.trang_thai = 'hoat-dong'
    and (p_footage is null or w.footage ? p_footage)
    and (p_phong_cach is null or exists (select 1 from jsonb_array_elements(w.phong_cach) pc where pc->>'ten' = p_phong_cach))
  order by
    (w.lan_cuoi > now() - interval '2 minutes') desc,
    (select count(*) from video_jobs j where j.worker_id = w.id
       and j.trang_thai in ('moi','dang-chuan-bi','canh-tram-xong','dang-lam-the','dang-dung','gop-y','dang-sua')),
    coalesce((w.cau_hinh->>'uoc_phut_dung')::numeric, 99),
    w.created_at
  limit 1 $$;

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
  -- loại video theo phong cách máy báo (thong-so.json "loai")
  new.loai := coalesce((select p->>'loai' from video_workers w cross join lateral jsonb_array_elements(w.phong_cach) p
                        where w.id = new.worker_id and p->>'ten' = new.phong_cach and p->>'loai' = 'do-hoa' limit 1), 'footage');
  if new.footage is null and new.loai <> 'do-hoa' then
    raise exception 'Phong cách "%" dựng từ footage: chọn thư mục footage', new.phong_cach;
  end if;
  new.trang_thai := case when new.trang_thai = 'cho-tai-len' then 'cho-tai-len' else 'moi' end;
  return new;
end $$;

-- Màn tạo video: phong cách kèm loại (để hiện các ô của video đồ họa)
create or replace function public.video_lua_chon() returns jsonb
  language sql stable security definer set search_path = public as $$
  with may as (
    select id, ten, footage, phong_cach, coalesce(lan_cuoi > now() - interval '2 minutes', false) as bat
    from video_workers where dang_nhan_viec and trang_thai = 'hoat-dong'
  ), ft as (
    select f.ten_ft, jsonb_agg(jsonb_build_object('may', m.ten, 'bat', m.bat) order by m.bat desc, m.ten) as o_dau,
           bool_or(m.bat) as bat
    from may m cross join lateral jsonb_array_elements_text(m.footage) as f(ten_ft)
    where video_footage_duoc(f.ten_ft)
    group by f.ten_ft
  ), pc as (
    select distinct on (p->>'ten') p->>'ten' as ten, coalesce((p->>'rieng')::boolean, false) as rieng,
           coalesce(p->>'loai', 'footage') as loai
    from may m cross join lateral jsonb_array_elements(m.phong_cach) p order by p->>'ten', (p->>'rieng')::boolean
  )
  select case when not video_thay() then null else jsonb_build_object(
    'footage', coalesce((select jsonb_agg(jsonb_build_object('ten', ten_ft, 'o_dau', o_dau, 'bat', bat) order by ten_ft desc) from ft), '[]'::jsonb),
    'phong_cach', coalesce((select jsonb_agg(jsonb_build_object('ten', ten, 'rieng', rieng, 'loai', loai) order by ten) from pc), '[]'::jsonb),
    'may_dang_bat', coalesce((select bool_or(bat) from may), false),
    'so_may', (select count(*) from may)) end $$;

-- Tải file lên xong → giao cho máy
create or replace function public.video_bat_dau(p_job uuid) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not video_co_quyen('lam') then raise exception 'Không có quyền'; end if;
  perform video_chuyen(p_job, '{cho-tai-len}', 'moi', 'thong-bao', jsonb_build_object('admin_dat', 'bat-dau', 'ly_do', 'Đã tải file lên'));
end $$;

-- Cổng 1: duyệt dàn ý. Video đồ họa (dàn ý = kế hoạch cảnh) không có bước cảnh trám → máy làm giọng + hình luôn
create or replace function public.video_duyet_dan_y(p_job uuid, p_ghi_chu text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not video_co_quyen('lam') then raise exception 'Không có quyền'; end if;
  perform video_chuyen(p_job, '{cho-duyet-dan-y}',
    case when (select loai from video_jobs where id = p_job) = 'do-hoa' then 'canh-tram-xong' else 'cho-canh-tram' end,
    'duyet', jsonb_build_object('buoc', 'dan-y', 'ghi_chu', p_ghi_chu));
end $$;

-- Cổng 2 (đồ họa): vẽ lại các hình có góp ý. p_gop_y = {"tên hình": "góp ý", ...}
create or replace function public.video_ve_lai_hinh(p_job uuid, p_gop_y jsonb) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not video_co_quyen('lam') then raise exception 'Không có quyền'; end if;
  if jsonb_typeof(p_gop_y) <> 'object' or p_gop_y = '{}'::jsonb then raise exception 'Ghi góp ý cho ít nhất 1 hình'; end if;
  perform video_chuyen(p_job, '{cho-duyet-the}', 'canh-tram-xong', 'duyet',
    jsonb_build_object('buoc', 'hinh', 've_lai', p_gop_y));
end $$;

-- Hủy: thêm trạng thái chờ tải lên
create or replace function public.video_huy(p_job uuid, p_ly_do text) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not video_co_quyen('lam') then raise exception 'Không có quyền'; end if;
  perform video_chuyen(p_job,
    '{cho-tai-len,moi,dang-chuan-bi,cho-duyet-dan-y,cho-canh-tram,canh-tram-xong,dang-lam-the,cho-duyet-the,dang-dung,cho-xem-nhap,gop-y,dang-sua,loi}',
    'huy', 'huy', jsonb_build_object('ly_do', coalesce(p_ly_do, '')));
  update video_jobs set thong_bao = 'Đã hủy' || coalesce(': ' || nullif(p_ly_do, ''), '') where id = p_job;
end $$;

-- Chuyển máy: video không footage thì máy mới chỉ cần có phong cách
create or replace function public.video_chuyen_may(p_job uuid, p_may uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare ft text; pc text;
begin
  if not video_admin_ok() then raise exception 'Chỉ admin'; end if;
  select footage, phong_cach into ft, pc from video_jobs where id = p_job;
  if not exists (select 1 from video_workers where id = p_may and trang_thai = 'hoat-dong') then
    raise exception 'Máy không hoạt động';
  end if;
  if ft is not null and not exists (select 1 from video_workers where id = p_may and footage ? ft) then
    raise exception 'Máy này không có thư mục footage "%" (chép footage sang trước)', ft;
  end if;
  if ft is null and not exists (select 1 from video_workers w cross join lateral jsonb_array_elements(w.phong_cach) p
                                where w.id = p_may and p->>'ten' = pc) then
    raise exception 'Máy này không có phong cách "%"', pc;
  end if;
  perform set_config('video.mo_lai', '1', true);
  update video_jobs set worker_id = p_may, trang_thai = 'moi', thong_bao = 'Admin chuyển máy — làm lại từ đầu',
         updated_at = now() where id = p_job;
  insert into video_su_kien (job_id, loai, noi_dung) values (p_job, 'thong-bao',
    jsonb_build_object('admin_dat', 'chuyen-may', 'ly_do', 'Chuyển sang máy ' || (select ten from video_workers where id = p_may)));
end $$;

do $$
declare f text;
begin
  foreach f in array array['video_tim_may(text,text)', 'video_lua_chon()', 'video_bat_dau(uuid)', 'video_duyet_dan_y(uuid,text)',
                           'video_ve_lai_hinh(uuid,jsonb)', 'video_huy(uuid,text)', 'video_chuyen_may(uuid,uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $$;
