-- Đăng bài (giai đoạn C1): đăng video lên Facebook / TikTok / Instagram qua Buffer. Kế hoạch: docs/KE-HOACH-DANG-BAI.md
--
-- dang_bai       = 1 video cần đăng (từ Video editor đã chốt hoặc dựng tay): link Drive, caption dùng chung, giờ đăng.
-- dang_bai_kenh  = 1 dòng cho mỗi kênh của bài đó: bài nháp / bài lên lịch trên Buffer, trạng thái, link bài, số liệu.
--
-- Trạng thái 1 kênh:
--   cho-chuan-bi  vừa duyệt, chờ app tải video lên Buffer + tạo bài nháp
--   nhap-buffer   đã có bài NHÁP trên Buffer (video tải sẵn, không chiếm chỗ) — chờ tới lượt có chỗ lên lịch
--   len-lich      đã lên lịch trên Buffer (chiếm 1 trong 10 chỗ gói miễn phí)
--   da-dang       Buffer đã đăng (có link bài)
--   loi           Buffer / Drive báo lỗi → danh sách "Cần đăng tay"
--   dang-tay      chủ shop đã đăng tay
--   huy           bỏ kênh này
-- Quyền: ô tick "dang-bai" (Cài đặt → Phân quyền); admin toàn quyền. Việc chạy định kỳ (GitHub Actions) dùng service key.

create table if not exists dang_bai (
  id uuid primary key default gen_random_uuid(),
  ten text not null,
  nguon text not null default 'tay' check (nguon in ('video', 'tay')),
  video_job_id uuid references video_jobs(id) on delete set null,
  san_pham text,                                   -- tên / mã sản phẩm (video dựng tay: để AI viết caption)
  ghi_chu text,                                    -- ý chính của video (video dựng tay)
  link_drive text,
  caption text not null default '',
  kenh text[] not null default '{facebook,tiktok,instagram}',
  gio_dang timestamptz,
  trang_thai text not null default 'soan' check (trang_thai in ('soan', 'da-duyet', 'huy')),
  -- video trên Buffer (tải 1 lần, dùng cho mọi kênh)
  buffer_asset_id text,
  dai_giay numeric,
  dung_luong bigint,
  loi text,                                        -- lỗi chung (link Drive hỏng, Buffer không nhận video...)
  viec text not null default 'idle' check (viec in ('idle', 'dang-chay')),  -- đang tải video / viết caption
  viec_luc timestamptz,
  tao_boi uuid references auth.users(id) on delete set null default auth.uid(),
  duyet_boi uuid references auth.users(id) on delete set null,
  duyet_luc timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists dang_bai_gio on dang_bai (gio_dang);
create index if not exists dang_bai_video on dang_bai (video_job_id);

create table if not exists dang_bai_kenh (
  id uuid primary key default gen_random_uuid(),
  dang_bai_id uuid not null references dang_bai(id) on delete cascade,
  kenh text not null check (kenh in ('facebook', 'tiktok', 'instagram')),
  kieu text,                                       -- facebook: reel | post (video > 4 phút); instagram: reel
  trang_thai text not null default 'cho-chuan-bi'
    check (trang_thai in ('cho-chuan-bi', 'nhap-buffer', 'len-lich', 'da-dang', 'loi', 'dang-tay', 'huy')),
  buffer_post_id text,
  gio_dang timestamptz,                            -- giờ Buffer sẽ đăng (có thể trễ hơn giờ hẹn nếu chờ chỗ)
  tre boolean not null default false,              -- lên lịch trễ hơn giờ hẹn vì Buffer hết chỗ
  da_dang_luc timestamptz,
  link text,                                       -- link bài đã đăng (Buffer trả về, hoặc dán khi đăng tay)
  loi text,
  so_lieu jsonb,                                   -- số liệu mới nhất {views, reach, reactions, comments, shares, saves, ...}
  so_lieu_moc jsonb not null default '{}',         -- chụp lại theo mốc {"1d": {...}, "7d": {...}, "30d": {...}}
  so_lieu_luc timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (dang_bai_id, kenh)
);
create index if not exists dang_bai_kenh_tt on dang_bai_kenh (trang_thai, gio_dang);

alter table dang_bai enable row level security;
alter table dang_bai_kenh enable row level security;
drop policy if exists "dang_bai" on dang_bai;
create policy "dang_bai" on dang_bai for all to authenticated using (co_quyen('dang-bai')) with check (co_quyen('dang-bai'));
drop policy if exists "dang_bai" on dang_bai_kenh;
create policy "dang_bai" on dang_bai_kenh for all to authenticated using (co_quyen('dang-bai')) with check (co_quyen('dang-bai'));

-- Người có quyền Đăng bài xem được video đã chốt (tên, kịch bản, file) để tạo bài đăng, kể cả khi không có quyền Video editor
drop policy if exists "dang_bai_xem" on video_jobs;
create policy "dang_bai_xem" on video_jobs for select to authenticated using (co_quyen('dang-bai') and trang_thai = 'xong');

-- Chi phí viết caption bằng AI: purpose "dang-bai:caption" (tự hiện ở Cài đặt → Chi phí AI)
alter table llm_calls add column if not exists dang_bai_id uuid references dang_bai(id) on delete set null;
