'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  chuanBi, doiGio, KENH, KENH_ANH, KHO_ANH, kiemLinkDrive, linkFile, maDrive, maThuMuc, rutVe, timVideoThuMuc, TOI_DA_ANH, vietCaption,
  type AnhBai, type VideoTrongThuMuc,
} from '@app/dang-bai';
import { userClient } from '@app/du-an';
import { kiemQuyen } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase';

const s = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const MA_KENH = KENH.map((k) => k.ma) as string[];

/** "2026-12-08T19:30" (giờ Việt Nam, ô chọn ngày giờ) → ISO có múi giờ +07:00 */
const gioVN = (v: string) => (v ? new Date(`${v}:00+07:00`).toISOString() : null);

/** Việc chạy nền: trên Netlify gọi Background Function (tối đa 15 phút); trên máy chạy luôn trong tiến trình dev. */
async function giaoViec(viec: 'chuan-bi' | 'caption', id: string, yeuCau = ''): Promise<string | null> {
  const supabase = await supabaseServer();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return 'Phiên đăng nhập hết hạn, đăng nhập lại.';
  if (process.env.NETLIFY) {
    const h = await headers();
    const origin = `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`;
    const res = await fetch(`${origin}/.netlify/functions/dang-bai-background`, {
      method: 'POST',
      body: JSON.stringify({ viec, id, yeuCau, token: session.access_token }),
    });
    if (!res.ok && res.status !== 202) return `Không khởi động được việc chạy nền (HTTP ${res.status}).`;
  } else {
    const db = userClient(session.access_token);
    void (viec === 'chuan-bi' ? chuanBi(db, id) : vietCaption(db, id, yeuCau));
  }
  return null;
}

/** Ảnh tải lên kho ở trình duyệt: "<tháng>/<tên ngẫu nhiên>.jpg". */
const DUONG_ANH = /^[\w-]+\/[\w.-]+\.(jpe?g|png|webp)$/i;

/** Danh sách ảnh (ô ẩn "anh", JSON, đúng thứ tự đăng). Giữ id Buffer của ảnh đã tải từ bản cũ — không tin trình duyệt. */
function docAnh(f: FormData, cu: AnhBai[] = []): AnhBai[] | string {
  let ds: unknown;
  try { ds = JSON.parse(String(f.get('anh') ?? '[]')); } catch { return 'Danh sách ảnh bị hỏng — tải lại trang rồi thử lại.'; }
  if (!Array.isArray(ds)) return 'Danh sách ảnh bị hỏng — tải lại trang rồi thử lại.';
  const ra: AnhBai[] = [];
  for (const a of ds as Record<string, unknown>[]) {
    const p = String(a?.p ?? '');
    if (!DUONG_ANH.test(p)) return `Ảnh không hợp lệ: ${p.slice(0, 80)}`;
    if (ra.some((x) => x.p === p)) continue;
    ra.push({
      p, w: Number(a.w) || undefined, h: Number(a.h) || undefined, ten: String(a.ten ?? '').slice(0, 120) || undefined,
      buffer_id: cu.find((x) => x.p === p)?.buffer_id ?? null,
    });
  }
  if (ra.length > TOI_DA_ANH) return `Tối đa ${TOI_DA_ANH} ảnh một bài (giới hạn của Instagram) — đang có ${ra.length}.`;
  return ra;
}

/** Xóa khỏi kho những ảnh bị bỏ khỏi bài. */
async function xoaAnhBo(supabase: Awaited<ReturnType<typeof supabaseServer>>, cu: AnhBai[], moi: AnhBai[]) {
  const bo = cu.filter((a) => !moi.some((m) => m.p === a.p)).map((a) => a.p);
  if (bo.length) await supabase.storage.from(KHO_ANH).remove(bo);
}

function docForm(f: FormData) {
  return {
    ten: s(f, 'ten'),
    link_drive: s(f, 'link_drive') || null,
    san_pham: s(f, 'san_pham') || null,
    ghi_chu: s(f, 'ghi_chu') || null,
    caption: String(f.get('caption') ?? ''),
    tieu_de: s(f, 'tieu_de') || null,
    kenh: f.getAll('kenh').map(String).filter((k) => (f.get('loai') === 'anh' ? (KENH_ANH as string[]) : MA_KENH).includes(k)),
    gio_dang: gioVN(s(f, 'gio_dang')),
  };
}

/** Link thư mục Drive → link file video bên trong (đúng 1 video thì tự chọn; nhiều video thì bắt chọn). */
async function giaiLinkThuMuc(link: string | null): Promise<{ link: string | null; loi?: string }> {
  if (!link || !maThuMuc(link)) return { link };
  const kq = await timVideoThuMuc(link);
  if (!kq.ok) return { link, loi: kq.loi };
  if (kq.videos.length > 1) return { link, loi: `Thư mục có ${kq.videos.length} video — bấm "🔍 Tìm video trong thư mục" rồi chọn 1 video.` };
  return { link: kq.videos[0]!.link };
}

/** Nút "Tìm video trong thư mục" ở form soạn bài. */
export async function timVideoDrive(link: string): Promise<{ loi?: string; videos: VideoTrongThuMuc[] }> {
  const denied = await kiemQuyen('dang-bai');
  if (denied) return { loi: denied, videos: [] };
  const kq = await timVideoThuMuc(link);
  return { loi: kq.loi, videos: kq.videos };
}

/** Có kênh đã đăng (Buffer hoặc đăng tay) → khóa: không rút về, không hủy (chủ shop chốt 2026-12-08). */
async function daDangKenhNao(supabase: Awaited<ReturnType<typeof supabaseServer>>, id: string): Promise<boolean> {
  const { count } = await supabase.from('dang_bai_kenh').select('id', { count: 'exact', head: true })
    .eq('dang_bai_id', id).in('trang_thai', ['da-dang', 'dang-tay']);
  return !!count;
}

/** Giờ đăng phải sau bây giờ ít nhất 30 phút (chủ shop chốt 2026-12-08). Trả lời nhắc, hoặc null nếu ổn / chưa chọn giờ. */
const SOM_NHAT_PHUT = 30;
function kiemGio(iso: string | null): string | null {
  if (!iso) return null;
  if (new Date(iso).getTime() < Date.now() + SOM_NHAT_PHUT * 60_000) {
    return `Giờ đăng phải sau bây giờ ít nhất ${SOM_NHAT_PHUT} phút — chọn lại giờ.`;
  }
  return null;
}

// ───────────── Tạo ─────────────

/** Video dựng tay: dán link Drive + tên + sản phẩm. */
export async function taoBaiTay(_: string | null, f: FormData): Promise<string | null> {
  const denied = await kiemQuyen('dang-bai');
  if (denied) return denied;
  const d = docForm(f);
  const laAnh = f.get('loai') === 'anh';
  if (!d.ten) return laAnh ? 'Đặt tên cho bài đăng (vd tên sản phẩm).' : 'Đặt tên cho bài đăng (vd tên video).';
  const loiGio = kiemGio(d.gio_dang);
  if (loiGio) return loiGio;
  let them: Record<string, unknown> = {};
  if (laAnh) {
    const anh = docAnh(f);
    if (typeof anh === 'string') return anh;
    them = { loai: 'anh', anh, link_drive: null, tieu_de: null };
  } else {
    const gl = await giaiLinkThuMuc(d.link_drive);
    if (gl.loi) return gl.loi;
    d.link_drive = gl.link;
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('dang_bai').insert({ ...d, nguon: 'tay', ...them }).select('id').single();
  if (error) return `Lỗi lưu: ${error.message}`;
  // caption tự viết: "Tạo & lên lịch" = tạo + duyệt luôn (chủ shop chốt 2026-12-11) — chưa đủ thông tin thì bài vẫn được tạo, báo thiếu gì
  const kq = f.get('hanh_dong') === 'len-lich' ? await duyet(data.id) : null;
  redirect(`/dang-bai/${data.id}${kq ? `?kq=${encodeURIComponent(kq)}` : ''}`);
}

export interface KetQuaLink { link: string; ten?: string; id?: string; loi?: string }
const TOI_DA_LINK = 30;

/** Tên file video → tên bài tạm ("Mercurial review.mp4" → "Mercurial review"). */
const tenTuFile = (ten: string | undefined) => (ten ?? '').replace(/\.(mp4|mov|m4v|webm|mkv|avi)$/i, '').replace(/[_]+/g, ' ').trim().slice(0, 200);

/** Thêm nhiều video một lần (chủ shop chốt 2026-12-16): mỗi link file = 1 bài nháp; link thư mục → mỗi video trong thư mục = 1 bài.
 *  Bài ở trạng thái "đang soạn", caption trống, chưa giờ — chủ shop vào từng bài điền + lên lịch sau. Link lỗi / đã có bài → báo, bỏ qua. */
export async function taoNhieuVideo(links: string[]): Promise<{ loi?: string; ketQua: KetQuaLink[] }> {
  const denied = await kiemQuyen('dang-bai');
  if (denied) return { loi: denied, ketQua: [] };
  const ds = [...new Set(links.flatMap((l) => l.split(/\s+/)).map((l) => l.trim()).filter(Boolean))];
  if (!ds.length) return { loi: 'Dán ít nhất 1 link Drive.', ketQua: [] };
  if (ds.length > TOI_DA_LINK) return { loi: `Tối đa ${TOI_DA_LINK} link một lần — đang có ${ds.length}.`, ketQua: [] };

  // 1) Mỗi link → danh sách video { mã file, link file, tên }
  const ketQua: KetQuaLink[] = [];
  const video: { link: string; ma: string; linkFile: string; ten: string }[] = [];
  await Promise.all(ds.map(async (l) => {
    if (maThuMuc(l)) {
      const kq = await timVideoThuMuc(l);
      if (!kq.ok) { ketQua.push({ link: l, loi: kq.loi }); return; }
      for (const v of kq.videos) video.push({ link: l, ma: v.id, linkFile: v.link, ten: tenTuFile(v.ten) });
      return;
    }
    const ma = maDrive(l);
    if (!ma) { ketQua.push({ link: l, loi: 'Không phải link Drive (cần link file …/file/d/… hoặc link thư mục …/folders/…).' }); return; }
    const kd = await kiemLinkDrive(l);
    if (!kd.ok) { ketQua.push({ link: l, loi: kd.loi }); return; }
    video.push({ link: l, ma, linkFile: linkFile(ma), ten: tenTuFile(kd.ten) });
  }));

  // 2) Bỏ video đã có bài (chưa hủy) — tránh tạo trùng khi dán lại
  const supabase = await supabaseServer();
  const daCo = new Set<string>();
  if (video.length) {
    const { data } = await supabase.from('dang_bai').select('link_drive').neq('trang_thai', 'huy')
      .or(video.map((v) => `link_drive.ilike.%${v.ma}%`).join(','));
    for (const r of data ?? []) {
      const ma = maDrive(String(r.link_drive ?? ''));
      if (ma) daCo.add(ma);
    }
  }

  // 3) Tạo bài nháp, giữ thứ tự link đã dán
  const thuTu = (l: string) => ds.indexOf(l);
  video.sort((a, b) => thuTu(a.link) - thuTu(b.link));
  const daTao = new Set<string>();
  for (const v of video) {
    if (daCo.has(v.ma) || daTao.has(v.ma)) { ketQua.push({ link: v.link, ten: v.ten, loi: 'Video này đã có bài rồi — bỏ qua.' }); continue; }
    const { data, error } = await supabase.from('dang_bai')
      .insert({ ten: v.ten || 'Video dựng tay', nguon: 'tay', loai: 'video', link_drive: v.linkFile, caption: '' })
      .select('id').single();
    if (error) { ketQua.push({ link: v.link, ten: v.ten, loi: `Lỗi lưu: ${error.message}` }); continue; }
    daTao.add(v.ma);
    ketQua.push({ link: v.link, ten: v.ten, id: data.id });
  }
  ketQua.sort((a, b) => thuTu(a.link) - thuTu(b.link));
  revalidatePath('/dang-bai');
  return { ketQua };
}

/** Từ video đã chốt ở Video editor: điền sẵn tên; mở bài đã có nếu video này đã tạo bài. */
export async function taoTuVideo(f: FormData): Promise<void> {
  if (await kiemQuyen('dang-bai')) redirect('/dang-bai');
  const video = s(f, 'video');
  const supabase = await supabaseServer();
  const { data: cu } = await supabase.from('dang_bai').select('id').eq('video_job_id', video).neq('trang_thai', 'huy').limit(1).maybeSingle();
  if (cu) redirect(`/dang-bai/${cu.id}`);
  const { data: v } = await supabase.from('video_jobs').select('ten, ket_qua').eq('id', video).maybeSingle();
  const { data, error } = await supabase.from('dang_bai').insert({
    ten: v?.ten ?? 'Video', nguon: 'video', video_job_id: video,
    dai_giay: (v?.ket_qua as { dai?: number } | null)?.dai ?? null,
  }).select('id').single();
  if (error) throw new Error(error.message);
  redirect(`/dang-bai/${data.id}`);
}

// ───────────── Soạn ─────────────

export async function luuBai(_: string | null, f: FormData): Promise<string | null> {
  const denied = await kiemQuyen('dang-bai');
  if (denied) return denied;
  const id = s(f, 'id');
  const d = docForm(f);
  if (!d.ten) return 'Bài đăng cần tên.';
  const loiGio = kiemGio(d.gio_dang);
  if (loiGio) return loiGio;
  const supabase = await supabaseServer();
  const { data: cu } = await supabase.from('dang_bai').select('trang_thai, link_drive, loai, nguon, anh, anh_du, caption, caption_ai').eq('id', id).single();
  if (cu?.trang_thai !== 'soan') return 'Bài đã duyệt — bấm "Rút về sửa" trước khi sửa.';
  let them: Record<string, unknown>;
  let anhCu: AnhBai[] = [];
  let anhMoi: AnhBai[] = [];
  if (cu.loai === 'anh') {
    const duCu = (cu.anh_du ?? []) as AnhBai[];
    anhCu = [...((cu.anh ?? []) as AnhBai[]), ...duCu];
    const anh = docAnh(f, anhCu);
    if (typeof anh === 'string') return anh;
    // ảnh dự phòng (máy dựng chỉnh sẵn) bị đưa vào bài thì rời hàng dự phòng; ảnh bỏ ra khỏi bài của máy dựng thì về dự phòng
    const anh_du = duCu.filter((a) => !anh.some((m) => m.p === a.p));
    if (cu.nguon !== 'tay') {
      for (const a of (cu.anh ?? []) as AnhBai[]) {
        if (!anh.some((m) => m.p === a.p) && !anh_du.some((m) => m.p === a.p)) anh_du.push({ ...a, buffer_id: null });
      }
    }
    anhMoi = [...anh, ...anh_du];
    them = { anh, anh_du, link_drive: null, tieu_de: null };
  } else {
    const gl = await giaiLinkThuMuc(d.link_drive);
    if (gl.loi) return gl.loi;
    d.link_drive = gl.link;
    // đổi link Drive → video trên Buffer phải tải lại
    const doiLink = (cu.link_drive ?? '') !== (d.link_drive ?? '');
    them = doiLink ? { buffer_asset_id: null, dai_giay: null, dung_luong: null } : {};
  }
  // admin sửa lại caption AI → tính là caption admin viết (AI học phong cách từ đây; không còn nhãn "caption AI")
  if (cu.caption_ai && d.caption.trim() !== (cu.caption ?? '').trim()) them.caption_ai = false;
  const { error } = await supabase.from('dang_bai').update({
    ...d, ...them, loi: null, updated_at: new Date().toISOString(),
  }).eq('id', id);
  if (error) return `Lỗi lưu: ${error.message}`;
  await xoaAnhBo(supabase, anhCu, anhMoi);
  revalidatePath(`/dang-bai/${id}`);
  return f.get('hanh_dong') === 'duyet' ? duyet(id) : '✓ Đã lưu';
}

/** Duyệt: kiểm đủ thông tin → tạo dòng từng kênh → chạy nền: tải video lên Buffer + tạo bài nháp. */
async function duyet(id: string): Promise<string | null> {
  const supabase = await supabaseServer();
  const { data: b } = await supabase.from('dang_bai').select('*, dang_bai_kenh(kenh, trang_thai)').eq('id', id).single();
  if (!b) return 'Không thấy bài.';
  const laAnh = b.loai === 'anh';
  const thieu = [
    laAnh ? !(b.anh as AnhBai[] | null)?.length && 'ảnh' : !b.link_drive && 'link Drive',
    !b.caption?.trim() && 'caption', !b.kenh?.length && 'kênh đăng', !b.gio_dang && 'giờ đăng',
  ].filter(Boolean);
  if (thieu.length) return `Còn thiếu: ${thieu.join(', ')}.`;
  const loiGio = kiemGio(b.gio_dang);
  if (loiGio) return loiGio;
  if (laAnh && (b.kenh as string[]).some((k) => !(KENH_ANH as string[]).includes(k))) return 'Bài ảnh chỉ đăng Facebook / Instagram — bỏ tick kênh khác.';
  if (!laAnh && !b.buffer_asset_id) {
    const kd = await kiemLinkDrive(b.link_drive);
    if (!kd.ok) return kd.loi ?? 'Link Drive không dùng được.';
  }
  const daCo = new Set((b.dang_bai_kenh as { kenh: string }[]).map((k) => k.kenh));
  const moi = (b.kenh as string[]).filter((k) => !daCo.has(k)).map((kenh) => ({ dang_bai_id: id, kenh, gio_dang: b.gio_dang }));
  if (moi.length) {
    const { error } = await supabase.from('dang_bai_kenh').insert(moi);
    if (error) return `Lỗi: ${error.message}`;
  }
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from('dang_bai').update({ trang_thai: 'da-duyet', duyet_boi: user?.id, duyet_luc: new Date().toISOString(), loi: null }).eq('id', id);
  const loi = await giaoViec('chuan-bi', id);
  revalidatePath('/dang-bai', 'layout');
  return loi ?? (laAnh ? '✓ Đã lên lịch — đang đưa ảnh lên Buffer (vài chục giây), tới giờ app tự đăng.'
    : '✓ Đã lên lịch — đang tải video lên Buffer (1–3 phút), tới giờ app tự đăng.');
}

export async function vietCaptionAI(_: string | null, f: FormData): Promise<string | null> {
  const denied = await kiemQuyen('dang-bai');
  if (denied) return denied;
  const id = s(f, 'id');
  const supabase = await supabaseServer();
  // lưu những gì admin đang gõ trước để AI đọc được
  const d = docForm(f);
  // đánh dấu đang chạy ngay để trang bật tự tải lại (việc nền có thể khởi động chậm vài giây)
  await supabase.from('dang_bai').update({ ...d, viec: 'dang-chay', viec_luc: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', id).eq('trang_thai', 'soan');
  const loi = await giaoViec('caption', id, s(f, 'yeu_cau'));
  if (loi) await supabase.from('dang_bai').update({ viec: 'idle' }).eq('id', id);
  revalidatePath(`/dang-bai/${id}`);
  return loi ?? 'AI đang viết caption (~20 giây)…';
}

export async function rutVeSua(_: string | null, f: FormData): Promise<string | null> {
  const denied = await kiemQuyen('dang-bai');
  if (denied) return denied;
  const id = s(f, 'id');
  const supabase = await supabaseServer();
  if (await daDangKenhNao(supabase, id)) return 'Bài đã đăng — không rút về sửa được nữa.';
  const loi = await rutVe(supabase, id);
  if (loi.length) return `Không gỡ được trên Buffer: ${loi.join('; ')}`;
  await supabase.from('dang_bai').update({ trang_thai: 'soan', loi: null }).eq('id', id);
  revalidatePath('/dang-bai', 'layout');
  return '✓ Đã rút về — sửa xong bấm Lên lịch lại.';
}

/** Bài đã duyệt (chưa đăng kênh nào): đổi giờ đăng, không cần rút về. */
export async function doiGioDang(_: string | null, f: FormData): Promise<string | null> {
  const denied = await kiemQuyen('dang-bai');
  if (denied) return denied;
  const id = s(f, 'id');
  const gio = gioVN(s(f, 'gio_moi'));
  if (!gio) return 'Chọn giờ đăng mới.';
  const loiGio = kiemGio(gio);
  if (loiGio) return loiGio;
  const supabase = await supabaseServer();
  if (await daDangKenhNao(supabase, id)) return 'Bài đã đăng — không đổi giờ được nữa.';
  const { data: b } = await supabase.from('dang_bai').select('trang_thai, viec').eq('id', id).single();
  if (b?.trang_thai !== 'da-duyet') return 'Chỉ đổi giờ được bài đã duyệt (bài đang soạn thì sửa thẳng ở ô giờ đăng).';
  if (b.viec === 'dang-chay') return 'App đang tải video lên Buffer — chờ xong rồi đổi giờ.';
  let loi: string[];
  try {
    loi = await doiGio(supabase, id, new Date(gio));
  } catch (e) {
    return `Lỗi: ${(e as Error).message}`;
  }
  revalidatePath('/dang-bai', 'layout');
  return loi.length ? `Đổi giờ chưa trọn: ${loi.join('; ')}` : '✓ Đã đổi giờ đăng.';
}

export async function xoaBaiDang(f: FormData): Promise<void> {
  if (await kiemQuyen('dang-bai')) return;
  const id = s(f, 'id');
  const supabase = await supabaseServer();
  if (await daDangKenhNao(supabase, id)) return; // bài đã đăng: không hủy được
  await rutVe(supabase, id);
  const { data: b } = await supabase.from('dang_bai').update({ trang_thai: 'huy' }).eq('id', id).select('anh, anh_du').single();
  await xoaAnhBo(supabase, [...((b?.anh ?? []) as AnhBai[]), ...((b?.anh_du ?? []) as AnhBai[])], []); // bài hủy: dọn ảnh trong kho
  revalidatePath('/dang-bai', 'layout');
  redirect('/dang-bai');
}

// ───────────── Kênh lỗi / đăng tay ─────────────

/** Thử lại 1 kênh lỗi: quay về bước chuẩn bị (tải lại video nếu lỗi do video). */
export async function thuLaiKenh(f: FormData): Promise<void> {
  if (await kiemQuyen('dang-bai')) return;
  const supabase = await supabaseServer();
  const { data: k } = await supabase.from('dang_bai_kenh').select('dang_bai_id').eq('id', s(f, 'kenh_id')).single();
  if (!k) return;
  await supabase.from('dang_bai_kenh').update({ trang_thai: 'cho-chuan-bi', loi: null, buffer_post_id: null, updated_at: new Date().toISOString() }).eq('id', s(f, 'kenh_id'));
  const { data: b } = await supabase.from('dang_bai').select('loi, loai, anh').eq('id', k.dang_bai_id).single();
  // lỗi chung → tải lại video / ảnh
  if (b?.loi) {
    await supabase.from('dang_bai').update({
      loi: null, buffer_asset_id: null,
      ...(b.loai === 'anh' ? { anh: ((b.anh ?? []) as AnhBai[]).map((a) => ({ ...a, buffer_id: null })) } : {}),
    }).eq('id', k.dang_bai_id);
  }
  await giaoViec('chuan-bi', k.dang_bai_id);
  revalidatePath('/dang-bai', 'layout');
}

export async function daDangTay(f: FormData): Promise<void> {
  if (await kiemQuyen('dang-bai')) return;
  const supabase = await supabaseServer();
  await supabase.from('dang_bai_kenh').update({
    trang_thai: 'dang-tay', link: s(f, 'link') || null, da_dang_luc: new Date().toISOString(), updated_at: new Date().toISOString(),
  }).eq('id', s(f, 'kenh_id'));
  revalidatePath('/dang-bai', 'layout');
}
