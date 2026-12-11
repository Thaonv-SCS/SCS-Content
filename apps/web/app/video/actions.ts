'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { moHinhVe } from '@app/core';
import { currentUser, type VideoQuyen } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase';
import {
  BUOC, KIEU_CHU_AVATAR, NGUON_LOI, NGUON_LOI_AVATAR, TAO_COVER, uocTienAvatar,
  type Cong1Avatar, type NguonLoi, type SuaAvatar,
} from '@/lib/video';

// Mọi thao tác đều gọi hàm video_* trong database — hàm tự kiểm tra quyền (giao diện chỉ là lớp ngoài).

async function can(q: VideoQuyen | 'admin'): Promise<string | null> {
  const me = await currentUser();
  if (!me) return 'Chưa đăng nhập.';
  if (q === 'admin') return me.role === 'admin' ? null : 'Chỉ admin.';
  return me.videoQuyen.includes(q) ? null : 'Tài khoản chưa có quyền này.';
}

const s = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

// ───────────── Người làm ─────────────
export async function taoViec(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('lam');
  if (denied) return denied;
  const ten = s(f, 'ten');
  const footage = s(f, 'footage');
  if (!ten || !footage) return 'Cần tên video và thư mục footage.';
  const mo_hinh: Record<string, { model: string; effort: string }> = {};
  for (const b of BUOC) {
    const model = s(f, `model_${b.ma}`);
    const effort = s(f, `effort_${b.ma}`) || 'medium';
    if (model && (model !== b.macDinh || effort !== 'medium')) mo_hinh[b.ma] = { model, effort };
  }
  const supabase = await supabaseServer();
  const duAn = await chupDuAn(supabase, s(f, 'du_an_id'));
  if (typeof duAn === 'string') return duAn;
  const tuDuAn = duAn;
  const { data, error } = await supabase.from('video_jobs')
    .insert({ ten, footage, phong_cach: s(f, 'phong_cach') || 'co-ban', hook_goi_y: s(f, 'hook') || null, mo_hinh, ...tuDuAn })
    .select('id').single();
  if (error) return /du_an_id|kich_ban/.test(error.message) ? 'Chưa chạy migration 0028 (video từ dự án) trên Supabase.' : error.message;
  revalidatePath('/video');
  redirect(`/video/${data.id}`);
}

type Sb = Awaited<ReturnType<typeof supabaseServer>>;

/** Video từ Dự án video: chụp lại kịch bản + shotlist hiện tại (đọc ở máy chủ, không tin dữ liệu gửi từ trình duyệt). */
async function chupDuAn(supabase: Sb, duAnId: string): Promise<Record<string, unknown> | string> {
  if (!duAnId) return {};
  const lay = (buoc: string) =>
    supabase.from('du_an_phien_ban').select('noi_dung').eq('du_an_id', duAnId).eq('buoc', buoc).order('tao_luc', { ascending: false }).limit(1).maybeSingle();
  const [{ data: da }, { data: kb }, { data: sl }] = await Promise.all([
    supabase.from('du_an').select('ten').eq('id', duAnId).maybeSingle(),
    lay('kich-ban'),
    lay('shotlist'),
  ]);
  if (!da || !kb) return 'Không đọc được kịch bản của dự án (hoặc tài khoản không có quyền xem dự án).';
  return { du_an_id: duAnId, kich_ban: { du_an: da.ten, kich_ban: kb.noi_dung, shotlist: sl?.noi_dung ?? null } };
}

/** Tạo video phong cách Đồ họa (gọi từ trình duyệt, không chuyển trang): có file cần tải lên thì việc nằm ở
 *  "chờ tải file lên" — trình duyệt tải xong gọi batDau() mới giao máy. Thư mục chuẩn bị sẵn không bắt buộc. */
export async function taoVideoDoHoa(f: FormData): Promise<{ loi?: string; id?: string }> {
  const denied = await can('lam');
  if (denied) return { loi: denied };
  const ten = s(f, 'ten');
  const footage = s(f, 'footage') || null;
  const loaiLoi = s(f, 'loai_loi') as NguonLoi;
  const noiDung = s(f, 'noi_dung');
  const soFile = Number(s(f, 'so_file')) || 0;
  if (!ten) return { loi: 'Cần tên video.' };
  if (!(loaiLoi in NGUON_LOI)) return { loi: 'Chọn lời đọc lấy từ đâu.' };
  if ((loaiLoi === 'kich-ban' || loaiLoi === 'y-tuong') && !noiDung) return { loi: loaiLoi === 'kich-ban' ? 'Dán kịch bản vào ô lời đọc.' : 'Gõ ý tưởng vào ô lời đọc.' };
  if (loaiLoi === 'file' && !footage && !soFile) return { loi: 'Lời theo file: chọn thư mục chuẩn bị sẵn hoặc tải file ghi âm / kich-ban.txt lên.' };
  if (loaiLoi === 'du-an' && !s(f, 'du_an_id')) return { loi: 'Video này không tạo từ Dự án video.' };
  const supabase = await supabaseServer();
  const duAn = loaiLoi === 'du-an' ? await chupDuAn(supabase, s(f, 'du_an_id')) : {};
  if (typeof duAn === 'string') return { loi: duAn };
  // mô hình vẽ hình chọn ở Cài đặt → đi theo video (máy dựng đọc nao.json mo_hinh._ve) — chủ shop chốt 2026-12-11
  const { data: cd } = await supabase.rpc('mo_hinh_ai');
  const { data, error } = await supabase.from('video_jobs')
    .insert({ ten, footage, phong_cach: s(f, 'phong_cach'), nguon: { loai_loi: loaiLoi, noi_dung: noiDung }, mo_hinh: { _ve: moHinhVe(cd) },
              trang_thai: soFile ? 'cho-tai-len' : 'moi', ...duAn })
    .select('id').single();
  if (error) return { loi: /nguon|loai|cho-tai-len|null value/.test(error.message) ? `Chưa chạy migration 0031 (video Đồ họa) trên Supabase. (${error.message})` : error.message };
  revalidatePath('/video');
  return { id: data.id };
}

/** Tạo video phong cách Avatar: cần thư mục footage có Canh tram (giao cho máy chứa thư mục đó, như Cơ bản). */
export async function taoVideoAvatar(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('lam');
  if (denied) return denied;
  const ten = s(f, 'ten');
  const footage = s(f, 'footage');
  const loaiLoi = s(f, 'loai_loi');
  const noiDung = s(f, 'noi_dung');
  const kieuChu = s(f, 'kieu_chu') || 'hop';
  if (!ten || !footage) return 'Cần tên video và thư mục footage (có thư mục con Canh tram).';
  if (!(loaiLoi in NGUON_LOI_AVATAR)) return 'Chọn lời lấy từ đâu.';
  if (!(kieuChu in KIEU_CHU_AVATAR)) return 'Kiểu chữ không hợp lệ.';
  if (loaiLoi !== 'du-an' && !noiDung) return loaiLoi === 'kich-ban' ? 'Dán kịch bản vào ô lời.' : 'Gõ ý tưởng vào ô lời.';
  if (loaiLoi === 'du-an' && !s(f, 'du_an_id')) return 'Video này không tạo từ Dự án video.';
  const supabase = await supabaseServer();
  const duAn = loaiLoi === 'du-an' ? await chupDuAn(supabase, s(f, 'du_an_id')) : {};
  if (typeof duAn === 'string') return duAn;
  const { data, error } = await supabase.from('video_jobs')
    .insert({ ten, footage, phong_cach: s(f, 'phong_cach'), hook_goi_y: s(f, 'hook') || null,
              nguon: { loai_loi: loaiLoi, noi_dung: noiDung, kieu_chu: kieuChu, san_pham: s(f, 'san_pham') || ten }, ...duAn })
    .select('id').single();
  if (error) return /loai|avatar/.test(error.message) ? `Chưa chạy migration 0033 (video Avatar) trên Supabase. (${error.message})` : error.message;
  revalidatePath('/video');
  redirect(`/video/${data.id}`);
}

/** Cổng 1 video Avatar. Duyệt = bắt đầu tốn tiền HeyGen → chỉ admin; ước tính quá mức trần thì phải tích đồng ý.
 *  Tiền tính lại ở máy chủ từ nội dung máy nộp (không tin con số trình duyệt gửi). */
export async function duyetKeHoachAvatar(_: string | null, f: FormData): Promise<string | null> {
  const me = await currentUser();
  if (!me) return 'Chưa đăng nhập.';
  if (!me.videoQuyen.includes('lam') && me.role !== 'admin') return 'Tài khoản chưa có quyền này.';
  const job = s(f, 'job');
  const ghiChu = s(f, 'ghi_chu');
  let sua: SuaAvatar = {};
  try { sua = JSON.parse(s(f, 'sua') || '{}'); } catch { return 'Dữ liệu sửa bị hỏng — tải lại trang.'; }
  const engine = s(f, 'engine');
  if (engine && !/^[\w.-]+$/.test(engine)) return 'Engine không hợp lệ.';
  if (s(f, 'hanh_dong') === 'lam-lai') {
    if (!ghiChu) return 'Ghi góp ý (muốn kế hoạch đổi thế nào) trước khi bấm lập lại.';
    return goiRpc('video_lam_lai_dan_y', { p_job: job, p_ghi_chu: JSON.stringify({ ghi_chu: ghiChu, ...(engine ? { engine } : {}) }) }, `/video/${job}`);
  }
  if (me.role !== 'admin') return 'Video Avatar: chỉ admin duyệt kế hoạch đoạn (bước này bắt đầu tốn tiền HeyGen).';
  const supabase = await supabaseServer();
  const { data: sk } = await supabase.from('video_su_kien').select('noi_dung').eq('job_id', job).eq('loai', 'doan-avatar')
    .order('id', { ascending: false }).limit(1).maybeSingle();
  const c = sk?.noi_dung as Cong1Avatar | undefined;
  if (!c?.doan) return 'Không đọc được kế hoạch đoạn máy nộp.';
  if (engine && c.engines && !c.engines.some((e) => e.ma === engine)) return 'Engine này máy không cho chọn — tải lại trang.';
  const uoc = uocTienAvatar(c, sua, engine || undefined);
  const dongY = f.get('dong_y_tien') === 'on';
  if (uoc.usd > (c.tran_usd ?? 5) && !dongY) return `Ước tính HeyGen $${uoc.usd.toFixed(2)} quá mức trần $${c.tran_usd ?? 5}: tích ô đồng ý rồi mới duyệt.`;
  return goiRpc('video_duyet_dan_y',
    { p_job: job, p_ghi_chu: JSON.stringify({ sua, ghi_chu: ghiChu, dong_y_tien: dongY, uoc_usd: uoc.usd, ...(engine && engine !== c.engine ? { engine } : {}) }) }, `/video/${job}`);
}

/** Bản nháp video Avatar → về cổng 1 để sửa lời / đổi look (duyệt lại thì chỉ đoạn đổi mới làm lại HeyGen). */
export async function veCong1Avatar(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('lam');
  if (denied) return denied;
  const job = s(f, 'job');
  return goiRpc('video_avatar_ve_cong_1', { p_job: job, p_ly_do: s(f, 'ly_do') }, `/video/${job}`);
}

/** Tải file lên xong → giao việc cho máy. */
export async function batDau(job: string): Promise<string | null> {
  const denied = await can('lam');
  if (denied) return denied;
  return goiRpc('video_bat_dau', { p_job: job }, `/video/${job}`);
}

export async function batDauForm(_: string | null, f: FormData): Promise<string | null> {
  return batDau(s(f, 'job'));
}

/** Cổng duyệt hình (video Đồ họa): hình có góp ý → máy vẽ lại; không góp ý gì → duyệt hết, máy dựng. */
export async function duyetHinh(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('lam');
  if (denied) return denied;
  const job = s(f, 'job');
  const gopY: Record<string, string> = {};
  // chấm neo kéo tay: {hình: {điểm: [x, y]}} — máy ghi thẳng, không gọi AI
  const neo: Record<string, Record<string, [number, number]>> = {};
  for (const [k, v] of f.entries()) {
    if (k.startsWith('gy_') && String(v).trim()) gopY[k.slice(3)] = String(v).trim();
    if (k.startsWith('neo_')) {
      try { neo[k.slice(4)] = JSON.parse(String(v)); } catch { /* bỏ qua ô hỏng */ }
    }
  }
  const coNeo = Object.keys(neo).length > 0;
  if (s(f, 'hanh_dong') === 've-lai') {
    if (!Object.keys(gopY).length && !coNeo) return 'Ghi góp ý vào ô dưới hình cần vẽ lại (hoặc kéo chấm neo) trước đã.';
    return goiRpc('video_ve_lai_hinh', { p_job: job, p_gop_y: coNeo ? { ...gopY, _neo: neo } : gopY }, `/video/${job}`);
  }
  if (Object.keys(gopY).length) return 'Đang có góp ý cho hình: bấm "Vẽ lại hình có góp ý", hoặc xóa góp ý rồi mới duyệt.';
  return goiRpc('video_duyet_the', { p_job: job, p_ghi_chu: coNeo ? JSON.stringify({ neo }) : '' }, `/video/${job}`);
}

async function goiRpc(fn: string, args: Record<string, unknown>, path: string): Promise<string | null> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc(fn, args);
  if (error) return error.message;
  revalidatePath(path);
  return null;
}

export async function duyetDanY(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('lam');
  if (denied) return denied;
  const job = s(f, 'job');
  const fn = s(f, 'hanh_dong') === 'lam-lai' ? 'video_lam_lai_dan_y' : 'video_duyet_dan_y';
  return goiRpc(fn, { p_job: job, p_ghi_chu: s(f, 'ghi_chu') }, `/video/${job}`);
}

export async function xongCanhTram(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('lam');
  if (denied) return denied;
  const job = s(f, 'job');
  return goiRpc('video_xong_canh_tram', { p_job: job, p_ghi_chu: s(f, 'ghi_chu') }, `/video/${job}`);
}

export async function duyetThe(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('lam');
  if (denied) return denied;
  const job = s(f, 'job');
  return goiRpc('video_duyet_the', { p_job: job, p_ghi_chu: s(f, 'ghi_chu') }, `/video/${job}`);
}

/** Hủy video: không làm nữa (máy bỏ qua; admin mở lại được bằng "đặt lại bước"). */
export async function huyViec(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('lam');
  if (denied) return denied;
  const job = s(f, 'job');
  const loi = await goiRpc('video_huy', { p_job: job, p_ly_do: s(f, 'ly_do') }, `/video/${job}`);
  if (!loi) revalidatePath('/video');
  return loi;
}

// ───────────── Người duyệt ─────────────
export async function gopY(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('duyet');
  if (denied) return denied;
  const job = s(f, 'job');
  if (!s(f, 'gop_y') && !s(f, 'gop_y_cover')) return 'Ghi góp ý video hoặc góp ý cover trước đã.';
  // chỉ góp ý cover → máy không dựng lại video, chỉ làm lại cover (nhanh, rẻ)
  return goiRpc('video_gop_y', { p_job: job, p_gop_y: s(f, 'gop_y'), p_gop_y_cover: s(f, 'gop_y_cover') }, `/video/${job}`);
}

/** Nút "Tạo cover": máy làm cover mới (AI chọn khung + viết chữ) rồi đóng vào video, KHÔNG dựng lại video. */
export async function taoCover(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('duyet');
  if (denied) return denied;
  const job = s(f, 'job');
  return goiRpc('video_gop_y', { p_job: job, p_gop_y: '', p_gop_y_cover: TAO_COVER }, `/video/${job}`);
}

export async function chot(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('duyet');
  if (denied) return denied;
  const job = s(f, 'job');
  // 2026-12-06: bỏ đếm phút công người (video editor đã chốt dùng được) → gửi null
  return goiRpc('video_chot', { p_job: job, p_phut: null, p_dung_duoc: s(f, 'dung_duoc') || 'co' }, `/video/${job}`);
}

// ───────────── Admin ─────────────
export async function themMay(_: { khoa?: string; loi?: string } | null, f: FormData): Promise<{ khoa?: string; loi?: string }> {
  const denied = await can('admin');
  if (denied) return { loi: denied };
  if (!s(f, 'ten')) return { loi: 'Đặt tên máy (vd "Máy công ty").' };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('video_tao_may', { p_ten: s(f, 'ten') });
  if (error) return { loi: error.message };
  revalidatePath('/video/may');
  return { khoa: data as string };
}

export async function thaoTacMay(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('admin');
  if (denied) return denied;
  const may = s(f, 'may');
  switch (s(f, 'hanh_dong')) {
    case 'chon': return goiRpc('video_chon_may', { p_may: may }, '/video/may');
    case 'bo-nhan': return goiRpc('video_bo_nhan_viec', { p_may: may }, '/video/may');
    case 'tam-ngung': return goiRpc('video_tam_ngung_may', { p_may: may, p_tam_ngung: true }, '/video/may');
    case 'bat-lai': return goiRpc('video_tam_ngung_may', { p_may: may, p_tam_ngung: false }, '/video/may');
    case 'thu-hoi': return goiRpc('video_thu_hoi_may', { p_may: may }, '/video/may');
    default: return 'Thao tác không hợp lệ.';
  }
}

export async function datQuyen(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('admin');
  if (denied) return denied;
  const quyen = (['lam', 'duyet'] as const).filter((q) => f.get(q) === 'on');
  return goiRpc('video_dat_quyen', { p_user: s(f, 'user'), p_quyen: quyen }, '/video/may');
}

export async function datTrangThai(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('admin');
  if (denied) return denied;
  const job = s(f, 'job');
  return goiRpc('video_dat_trang_thai', { p_job: job, p_trang_thai: s(f, 'trang_thai'), p_ly_do: s(f, 'ly_do') || 'Admin chạy lại' }, `/video/${job}`);
}

/** Admin: chuyển 1 video sang máy khác (máy mới phải có footage đó; video làm lại từ dàn ý). */
export async function chuyenMay(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('admin');
  if (denied) return denied;
  const job = s(f, 'job');
  return goiRpc('video_chuyen_may', { p_job: job, p_may: s(f, 'may') }, `/video/${job}`);
}

/** Admin: quyền 1 thư mục footage — moi-nguoi / an (chỉ admin) / chi-cho (các tài khoản được tick). */
export async function datQuyenFootage(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('admin');
  if (denied) return denied;
  const nguoi = f.getAll('nguoi').map(String).filter(Boolean);
  const loi = await goiRpc('video_dat_quyen_footage',
    { p_footage: s(f, 'footage'), p_che_do: s(f, 'che_do'), p_nguoi: nguoi }, '/video/may');
  return loi ?? 'Đã lưu.';
}

export async function luuCaiDat(_: string | null, f: FormData): Promise<string | null> {
  const denied = await can('admin');
  if (denied) return denied;
  const supabase = await supabaseServer();
  const rows = [
    { key: 'video_tran_ngay_usd', value: Number(s(f, 'tran')) || 8 },
    { key: 'video_phien_ban_toi_thieu', value: Number(s(f, 'phien_ban')) || 0 },
    { key: 'video_giu_ban_xem_ngay', value: Number(s(f, 'giu_ngay')) || 14 },
  ].map((r) => ({ ...r, updated_at: new Date().toISOString() }));
  const { error } = await supabase.from('settings').upsert(rows);
  if (error) return error.message;
  revalidatePath('/video/may');
  return 'Đã lưu.';
}
