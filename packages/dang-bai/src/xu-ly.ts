/**
 * Các việc của Đăng bài (kế hoạch: docs/KE-HOACH-DANG-BAI.md).
 *   chuanBi    (bấm Duyệt — chạy nền với quyền người bấm): kiểm link Drive → Buffer tải video (bài ảnh: Buffer tải từng ảnh
 *              từ kho dang-bai-anh) → tạo bài NHÁP mỗi kênh
 *   dayHangCho (mỗi 2 giờ — GitHub Actions, service key): còn chỗ trên Buffer thì lên lịch bài gần giờ nhất
 *   capNhat    (mỗi 2 giờ, ban ngày): bài đã qua giờ hẹn → đã đăng (link) / lỗi (lý do) — 1 lượt gọi cả danh sách
 *   laySoLieu  (8h sáng): số liệu bài tròn 7 ngày (chủ shop chốt 18/12/2026: chỉ cần mốc 7 ngày, xem kỹ trên nền tảng)
 *   lamMoiBanLuu (4 giờ / lần ban ngày): bản lưu bài trên Buffer cho trang Đăng bài (trang không gọi Buffer)
 * TIẾT KIỆM LƯỢT GỌI BUFFER (gói miễn phí 3.000 lượt / 30 ngày, hết ngày 18/12/2026): không hỏi từng bài; không có việc thì không gọi.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import * as B from './buffer.ts';
import { kiemLinkDrive } from './drive.ts';

/** Chỉ lên lịch bài đến giờ trong 26 giờ tới: bài xa còn lâu không giữ chỗ của bài gần (gói miễn phí chỉ 10 chỗ). */
const CUA_SO_MS = 26 * 3600_000;
const SOM_NHAT_MS = 10 * 60_000;
const loiChu = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);
const bayGio = () => new Date().toISOString();

/** Mã tổ chức + kênh Buffer lưu sẵn (settings.dang_bai_buffer_kenh, 7 ngày hỏi lại 1 lần). Người không đọc được
 *  settings thì đọc qua hàm dang_bai_buffer (migration 0037); không có thì hỏi Buffer. */
const KHOA_KENH = 'dang_bai_buffer_kenh';
export const KHOA_BAN_LUU = 'dang_bai_buffer_bai';

async function docCaiDat(db: SupabaseClient, k: string): Promise<any> {
  const { data } = await db.from('settings').select('value').eq('key', k).maybeSingle();
  if (data?.value) return data.value;
  const r = await db.rpc('dang_bai_buffer', { k });
  return r.error ? null : r.data;
}

export async function kenhBuffer(db: SupabaseClient, moi = false): Promise<B.CacKenh> {
  const v = moi ? null : await docCaiDat(db, KHOA_KENH);
  if (v?.org && v?.kenh && Date.now() - new Date(v.luc).getTime() < 7 * 86400_000) {
    B.napBoNho(v);
    return v.kenh;
  }
  const kenh = await B.cacKenh(true);
  const org = await B.toChuc();
  // nhân viên không ghi được settings → bỏ qua (lượt hàng chờ sau sẽ lưu)
  await db.from('settings').upsert({ key: KHOA_KENH, value: { org, kenh, luc: bayGio() } });
  return kenh;
}

/** Kênh của bài: mã kênh lưu sẵn không còn (kênh kết nối lại trên Buffer) → hỏi lại Buffer 1 lần. */
async function layKenh(db: SupabaseClient, ds: B.CacKenh, kenh: string): Promise<{ id: string } | undefined> {
  const kb = ds[kenh as B.Kenh];
  if (kb) return kb;
  const moi = await kenhBuffer(db, true);
  Object.assign(ds, moi);
  return moi[kenh as B.Kenh];
}

/** Kho ảnh bài đăng (riêng tư, migration 0035). */
export const KHO_ANH = 'dang-bai-anh';
/** 1 ảnh của bài ảnh: p = đường dẫn trong kho; buffer_id = ảnh đã tải lên Buffer. */
export interface AnhBai { p: string; w?: number; h?: number; ten?: string; buffer_id?: string | null }

/** Bài ảnh: đưa lên Buffer những ảnh chưa có (Buffer tự tải qua link ký tạm 1 giờ), lưu lại id. Trả id theo đúng thứ tự đăng. */
async function chuanBiAnh(db: SupabaseClient, bai: { id: string; anh: AnhBai[] | null }): Promise<string[]> {
  const anh = [...(bai.anh ?? [])];
  if (!anh.length) throw new Error('Bài chưa có ảnh nào.');
  if (anh.length > B.TOI_DA_ANH) throw new Error(`Bài có ${anh.length} ảnh — tối đa ${B.TOI_DA_ANH} ảnh (giới hạn của Instagram).`);
  let doi = false;
  try {
    for (const a of anh) {
      if (a.buffer_id) continue;
      const { data, error } = await db.storage.from(KHO_ANH).createSignedUrl(a.p, 3600);
      if (error || !data) throw new Error(`Không mở được ảnh ${a.ten ?? a.p} trong kho: ${error?.message ?? 'không rõ'}`);
      const ts = await B.taiAnhTuLink(data.signedUrl, a.p.split('/').pop()!);
      a.buffer_id = ts.id;
      doi = true;
    }
  } finally {
    // ảnh nào tải xong thì lưu luôn (lỗi giữa chừng, lần sau không tải lại)
    if (doi) await db.from('dang_bai').update({ anh }).eq('id', bai.id);
  }
  return anh.map((a) => a.buffer_id!);
}

/** Video hay ảnh đã có sẵn trên Buffer để tạo bài. */
const taiSanBai = (bai: { loai?: string; buffer_asset_id?: string | null; anh?: AnhBai[] | null }) =>
  bai.loai === 'anh'
    ? { anhIds: (bai.anh ?? []).map((a) => a.buffer_id).filter((x): x is string => !!x) }
    : { assetId: bai.buffer_asset_id };

export async function chuanBi(db: SupabaseClient, id: string): Promise<void> {
  const { data: bai, error } = await db.from('dang_bai').select('*, dang_bai_kenh(*)').eq('id', id).single();
  if (error || !bai) throw new Error(error?.message ?? 'Không thấy bài đăng');
  await db.from('dang_bai').update({ viec: 'dang-chay', viec_luc: bayGio(), loi: null }).eq('id', id);
  const canLam = (bai.dang_bai_kenh as any[]).filter((k) => k.trang_thai === 'cho-chuan-bi');
  try {
    const kenhBuf = await kenhBuffer(db);
    const laAnh = bai.loai === 'anh';
    let { buffer_asset_id: asset, dai_giay: dai } = bai;
    let anhIds: string[] | undefined;
    if (laAnh) {
      anhIds = await chuanBiAnh(db, bai);
    } else if (!asset) {
      if (!bai.link_drive) throw new Error('Chưa có link Drive của video.');
      const kd = await kiemLinkDrive(bai.link_drive);
      if (!kd.ok) throw new Error(kd.loi);
      const ts = await B.taiVideoTuLink(kd.url!, `${bai.ten}.mp4`);
      asset = ts.id;
      dai = ts.video ? ts.video.durationMs / 1000 : null;
      await db.from('dang_bai').update({ buffer_asset_id: asset, dai_giay: dai, dung_luong: ts.size ?? kd.dungLuong ?? null }).eq('id', id);
    }
    const gio = new Date(Math.max(new Date(bai.gio_dang).getTime(), Date.now() + SOM_NHAT_MS));
    for (const k of canLam) {
      const kb = await layKenh(db, kenhBuf, k.kenh);
      try {
        if (!kb) throw new Error(`Buffer chưa kết nối kênh ${k.kenh}.`);
        if (laAnh && !B.KENH_ANH.includes(k.kenh)) throw new Error(`Bài ảnh chỉ đăng Facebook / Instagram, không đăng ${k.kenh}.`);
        const p = await B.taoBai({ kenhId: kb.id, kenh: k.kenh, text: bai.caption, assetId: asset, anhIds, gio, daiGiay: dai, nhap: true,
          tieuDe: B.tieuDeVideo(bai.caption, bai.ten, bai.tieu_de) });
        await db.from('dang_bai_kenh').update({
          trang_thai: 'nhap-buffer', buffer_post_id: p.id, kieu: B.metadataKenh(k.kenh, dai, laAnh).kieu,
          gio_dang: bai.gio_dang, loi: null, updated_at: bayGio(),
        }).eq('id', k.id);
      } catch (e) {
        await db.from('dang_bai_kenh').update({ trang_thai: 'loi', loi: loiChu(e), updated_at: bayGio() }).eq('id', k.id);
      }
    }
    // Duyệt xong: bài sắp tới giờ (trong cửa sổ hàng chờ) + Buffer còn chỗ → lên lịch luôn, không chờ lượt 2 giờ
    try {
      await dayHangCho(db);
    } catch (e) {
      console.error('Lên lịch ngay sau duyệt không được (lượt 2 giờ sẽ làm lại):', loiChu(e));
    }
  } catch (e) {
    // lỗi chung (link Drive, Buffer không nhận video...) → mọi kênh đang chờ vào "Cần đăng tay" kèm lý do
    await db.from('dang_bai').update({ loi: loiChu(e) }).eq('id', id);
    const ids = canLam.map((k) => k.id);
    if (ids.length) await db.from('dang_bai_kenh').update({ trang_thai: 'loi', loi: loiChu(e), updated_at: bayGio() }).in('id', ids);
  } finally {
    await db.from('dang_bai').update({ viec: 'idle', updated_at: bayGio() }).eq('id', id);
  }
}

/** Rút bài về soạn lại: xóa bài nháp / bài lên lịch trên Buffer của các kênh chưa đăng. Kênh đã đăng giữ nguyên. */
export async function rutVe(db: SupabaseClient, id: string): Promise<string[]> {
  const { data: ks } = await db.from('dang_bai_kenh').select('*').eq('dang_bai_id', id);
  const loi: string[] = [];
  for (const k of ks ?? []) {
    if (['da-dang', 'dang-tay'].includes(k.trang_thai)) continue;
    if (k.buffer_post_id) {
      try { await B.xoaBai(k.buffer_post_id); } catch (e) { loi.push(`${k.kenh}: ${loiChu(e)}`); continue; }
    }
    await db.from('dang_bai_kenh').delete().eq('id', k.id);
  }
  return loi;
}

/** Đổi giờ đăng bài đã duyệt (kênh chưa đăng). Kênh đã lên lịch: giờ mới trong cửa sổ hàng chờ → sửa giờ trên Buffer;
 *  xa hơn → đổi về bài nháp (trả chỗ lên lịch cho bài gần), tới gần giờ hàng chờ tự lên lịch lại. Trả danh sách lỗi. */
export async function doiGio(db: SupabaseClient, id: string, gioMoi: Date): Promise<string[]> {
  const { data: bai, error } = await db.from('dang_bai').select('*, dang_bai_kenh(*)').eq('id', id).single();
  if (error || !bai) throw new Error(error?.message ?? 'Không thấy bài đăng');
  const loi: string[] = [];
  const xa = gioMoi.getTime() > Date.now() + CUA_SO_MS;
  let kenhBuf: B.CacKenh | null = null;
  for (const k of bai.dang_bai_kenh as any[]) {
    if (['da-dang', 'dang-tay', 'huy'].includes(k.trang_thai)) continue;
    try {
      if (k.trang_thai === 'len-lich' && k.buffer_post_id) {
        if (!xa) {
          await B.doiGioBai(k.buffer_post_id, gioMoi);
        } else {
          kenhBuf ??= await kenhBuffer(db);
          const kb = await layKenh(db, kenhBuf, k.kenh);
          if (!kb) throw new Error(`Buffer chưa kết nối kênh ${k.kenh}.`);
          const p = await B.taoBai({ kenhId: kb.id, kenh: k.kenh, text: bai.caption, ...taiSanBai(bai), gio: gioMoi,
            daiGiay: bai.dai_giay, nhap: true, tieuDe: B.tieuDeVideo(bai.caption, bai.ten, bai.tieu_de) });
          await B.xoaBai(k.buffer_post_id);
          await db.from('dang_bai_kenh').update({ trang_thai: 'nhap-buffer', buffer_post_id: p.id }).eq('id', k.id);
        }
      }
      await db.from('dang_bai_kenh').update({ gio_dang: gioMoi.toISOString(), tre: false, updated_at: bayGio() }).eq('id', k.id);
    } catch (e) {
      loi.push(`${k.kenh}: ${loiChu(e)}`);
    }
  }
  await db.from('dang_bai').update({ gio_dang: gioMoi.toISOString(), updated_at: bayGio() }).eq('id', id);
  // giờ mới gần → kênh đang là nháp lên lịch luôn nếu Buffer còn chỗ
  if (!xa) await dayHangCho(db).catch((e) => loi.push(`lên lịch: ${loiChu(e)}`));
  return loi;
}

/** Bài đã qua giờ hẹn trên Buffer → đã đăng (lưu link) / lỗi ("Cần đăng tay" kèm lý do). Không có bài nào tới giờ thì
 *  không gọi Buffer; có thì 1 lượt lấy cả danh sách (ds = danh sách vừa lấy cho bản lưu thì khỏi gọi). Bài không thấy trong
 *  danh sách (bị xóa / đổi giờ tay trên Buffer) mới hỏi riêng. */
export async function capNhat(db: SupabaseClient, ghi: (s: string) => void = () => {}, ds?: B.BaiKenh[]): Promise<void> {
  const { data: ks } = await db.from('dang_bai_kenh').select('id, kenh, buffer_post_id, gio_dang')
    .eq('trang_thai', 'len-lich').not('buffer_post_id', 'is', null).lte('gio_dang', bayGio());
  if (!ks?.length) { ghi('  không có bài nào tới giờ'); return; }
  await kenhBuffer(db);
  if (!ds) {
    const som = Math.min(...ks.map((k) => new Date(k.gio_dang).getTime()));
    ds = await B.baiTrongKhoang(new Date(som - 3600_000), new Date(Date.now() + 3600_000));
  }
  const theoId = new Map(ds.map((b) => [b.id, b]));
  for (const k of ks) {
    let p: { trangThai: string; luc: string | null; link: string | null; loi?: string | null } | undefined = theoId.get(k.buffer_post_id);
    if (!p) {
      const r = await B.docBai(k.buffer_post_id);
      if (!r) {
        await db.from('dang_bai_kenh').update({ trang_thai: 'loi', loi: 'Bài đã bị xóa trên Buffer.', updated_at: bayGio() }).eq('id', k.id);
        ghi(`  ${k.kenh} ${k.id}: bị xóa trên Buffer`);
        continue;
      }
      p = { trangThai: r.status, luc: r.sentAt, link: r.externalLink, loi: r.error?.message };
    }
    if (p.trangThai === 'sent') {
      await db.from('dang_bai_kenh').update({ trang_thai: 'da-dang', da_dang_luc: p.luc ?? bayGio(), link: p.link, loi: null, updated_at: bayGio() }).eq('id', k.id);
      ghi(`  ${k.kenh} ${k.id}: đã đăng`);
    } else if (p.trangThai === 'error') {
      await db.from('dang_bai_kenh').update({ trang_thai: 'loi', loi: p.loi || 'Buffer báo lỗi khi đăng.', updated_at: bayGio() }).eq('id', k.id);
      ghi(`  ${k.kenh} ${k.id}: LỖI ${p.loi ?? ''}`);
    }
  }
}

/** Lên lịch bài đã duyệt khi Buffer còn chỗ (gần giờ trước). denGio: chỉ bài hẹn trước mốc này (ban đêm: trước 8h sáng).
 *  Không có bài chờ thì không gọi Buffer. */
export async function dayHangCho(db: SupabaseClient, ghi: (s: string) => void = () => {}, denGio?: Date): Promise<number> {
  const han = Math.min(Date.now() + CUA_SO_MS, denGio?.getTime() ?? Infinity);
  const { data: ks } = await db
    .from('dang_bai_kenh')
    .select('id, kenh, buffer_post_id, gio_dang, dang_bai!inner(id, ten, tieu_de, caption, buffer_asset_id, dai_giay, trang_thai, loai, anh)')
    .eq('trang_thai', 'nhap-buffer')
    .eq('dang_bai.trang_thai', 'da-duyet')
    .lte('gio_dang', new Date(han).toISOString())
    .order('gio_dang', { ascending: true });
  if (!ks?.length) return 0;
  const kenhBuf = await kenhBuffer(db);
  const cho = await B.choTrong();
  ghi(`Buffer: ${cho.dangDung}/${cho.toiDa} chỗ đang dùng, ${ks.length} bài chờ lên lịch`);
  let con = cho.con;
  let da = 0;
  for (const k of ks as any[]) {
    if (con <= 0) { ghi('  hết chỗ — chờ lần sau'); break; }
    const bai = k.dang_bai;
    const hen = new Date(k.gio_dang).getTime();
    const gio = new Date(Math.max(hen, Date.now() + 5 * 60_000));
    try {
      const kb = await layKenh(db, kenhBuf, k.kenh);
      if (!kb) throw new Error(`Buffer chưa kết nối kênh ${k.kenh}.`);
      const p = await B.taoBai({ kenhId: kb.id, kenh: k.kenh, text: bai.caption, ...taiSanBai(bai), gio, daiGiay: bai.dai_giay, nhap: false,
        tieuDe: B.tieuDeVideo(bai.caption, bai.ten, bai.tieu_de) });
      await db.from('dang_bai_kenh').update({
        trang_thai: 'len-lich', buffer_post_id: p.id, gio_dang: gio.toISOString(), tre: hen < Date.now() - 5 * 60_000,
        loi: null, updated_at: bayGio(),
      }).eq('id', k.id);
      if (k.buffer_post_id) await B.xoaBai(k.buffer_post_id).catch((e) => ghi(`  ⚠ không xóa được nháp ${k.buffer_post_id}: ${loiChu(e)}`));
      con--;
      da++;
      ghi(`  lên lịch ${k.kenh} lúc ${gio.toISOString()}`);
    } catch (e) {
      const m = loiChu(e);
      if (/limit/i.test(m)) { ghi(`  Buffer báo hết chỗ: ${m}`); break; } // chỗ bị dùng mất giữa chừng → lần sau
      await db.from('dang_bai_kenh').update({ trang_thai: 'loi', loi: m, updated_at: bayGio() }).eq('id', k.id);
      ghi(`  LỖI ${k.kenh}: ${m}`);
    }
  }
  return da;
}

/** Số liệu bài tròn 7 ngày (đăng cách đây 7–10 ngày, chưa có mốc 7 ngày) — 1 lượt gọi cả danh sách; không có bài thì
 *  không gọi. Chủ shop chốt 18/12/2026: 7 ngày là biết viral hay flop, số liệu kỹ xem trên nền tảng. */
export async function laySoLieu(db: SupabaseClient, ghi: (s: string) => void = () => {}): Promise<number> {
  const bay = Date.now() - 7 * 86400_000;
  const { data: ks } = await db.from('dang_bai_kenh').select('id, kenh, buffer_post_id, da_dang_luc, so_lieu_moc')
    .eq('trang_thai', 'da-dang').not('buffer_post_id', 'is', null)
    .gte('da_dang_luc', new Date(bay - 3 * 86400_000).toISOString()).lte('da_dang_luc', new Date(bay).toISOString());
  const can = (ks ?? []).filter((k) => !k.so_lieu_moc?.['7d']);
  if (!can.length) { ghi('Số liệu: không có bài tròn 7 ngày'); return 0; }
  await kenhBuffer(db);
  const t = can.map((k) => new Date(k.da_dang_luc).getTime());
  // giờ hẹn (dueAt) có thể sớm hơn giờ đăng thật (bài trễ) → nới 2 ngày
  const ds = await B.baiTrongKhoang(new Date(Math.min(...t) - 2 * 86400_000), new Date(Math.max(...t) + 3600_000), { soLieu: true, trangThai: ['sent'] });
  const theoId = new Map(ds.map((b) => [b.id, b]));
  let n = 0;
  for (const k of can) {
    const p = theoId.get(k.buffer_post_id);
    if (!p?.soLieu) continue;
    await db.from('dang_bai_kenh').update({
      so_lieu: p.soLieu, so_lieu_moc: { ...(k.so_lieu_moc ?? {}), '7d': p.soLieu }, so_lieu_luc: p.soLieuLuc ?? bayGio(), link: p.link ?? undefined,
    }).eq('id', k.id);
    n++;
  }
  ghi(`Số liệu: mốc 7 ngày ${n}/${can.length} bài`);
  return n;
}

/** Ngày giờ VN → đầu ngày VN cách hôm nay `n` ngày (giờ UTC). */
const dauNgayVN = (n: number) => {
  const vn = new Date(Date.now() + 7 * 3600_000);
  return new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate() + n) - 7 * 3600_000);
};

/** Bản lưu bài trên Buffer (4 tuần qua → 8 ngày tới, cả bài đăng tay) cho trang Đăng bài. Làm mới khi cũ hơn `tuoiPhut`.
 *  Trả danh sách nếu vừa lấy mới (dùng luôn cho capNhat), null nếu bản lưu còn mới. */
export async function lamMoiBanLuu(db: SupabaseClient, ghi: (s: string) => void = () => {}, tuoiPhut = 235): Promise<B.BaiKenh[] | null> {
  const cu = await docCaiDat(db, KHOA_BAN_LUU);
  if (cu?.luc && Date.now() - new Date(cu.luc).getTime() < tuoiPhut * 60_000) return null;
  await kenhBuffer(db);
  const tu = dauNgayVN(-27);
  const den = dauNgayVN(8);
  const ds = await B.baiTrongKhoang(tu, den);
  const gon = ds.map(({ soLieu: _a, soLieuLuc: _b, ...b }) => ({ ...b, chu: b.chu.slice(0, 300) }));
  await db.from('settings').upsert({ key: KHOA_BAN_LUU, value: { luc: bayGio(), tu: tu.toISOString(), den: den.toISOString(), ds: gon } });
  ghi(`  bản lưu: ${ds.length} bài trên Buffer`);
  return ds;
}
