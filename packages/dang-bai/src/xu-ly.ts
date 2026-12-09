/**
 * Các việc của Đăng bài (kế hoạch: docs/KE-HOACH-DANG-BAI.md).
 *   chuanBi    (bấm Duyệt — chạy nền với quyền người bấm): kiểm link Drive → Buffer tải video → tạo bài NHÁP mỗi kênh
 *   dayHangCho (mỗi 2 giờ — GitHub Actions, service key): còn chỗ trên Buffer thì lên lịch bài gần giờ nhất
 *   capNhat    (mỗi 2 giờ): đọc lại bài đã lên lịch → đã đăng (link) / lỗi (lý do)
 *   laySoLieu  (mỗi ngày): số liệu bài đã đăng trong 31 ngày (gói Buffer miễn phí chỉ xem được 31 ngày) + chụp mốc 1 / 7 / 30 ngày
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import * as B from './buffer.ts';
import { kiemLinkDrive } from './drive.ts';

/** Chỉ lên lịch bài đến giờ trong 26 giờ tới: bài xa còn lâu không giữ chỗ của bài gần (gói miễn phí chỉ 10 chỗ). */
const CUA_SO_MS = 26 * 3600_000;
const SOM_NHAT_MS = 10 * 60_000;
const loiChu = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);
const bayGio = () => new Date().toISOString();

export async function chuanBi(db: SupabaseClient, id: string): Promise<void> {
  const { data: bai, error } = await db.from('dang_bai').select('*, dang_bai_kenh(*)').eq('id', id).single();
  if (error || !bai) throw new Error(error?.message ?? 'Không thấy bài đăng');
  await db.from('dang_bai').update({ viec: 'dang-chay', viec_luc: bayGio(), loi: null }).eq('id', id);
  const canLam = (bai.dang_bai_kenh as any[]).filter((k) => k.trang_thai === 'cho-chuan-bi');
  try {
    const kenhBuffer = await B.cacKenh();
    let { buffer_asset_id: asset, dai_giay: dai } = bai;
    if (!asset) {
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
      const kb = kenhBuffer[k.kenh as B.Kenh];
      try {
        if (!kb) throw new Error(`Buffer chưa kết nối kênh ${k.kenh}.`);
        const p = await B.taoBai({ kenhId: kb.id, kenh: k.kenh, text: bai.caption, assetId: asset, gio, daiGiay: dai, nhap: true,
          tieuDe: B.tieuDeVideo(bai.caption, bai.ten, bai.tieu_de) });
        await db.from('dang_bai_kenh').update({
          trang_thai: 'nhap-buffer', buffer_post_id: p.id, kieu: B.metadataKenh(k.kenh, dai).kieu,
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
  let kenhBuffer: Awaited<ReturnType<typeof B.cacKenh>> | null = null;
  for (const k of bai.dang_bai_kenh as any[]) {
    if (['da-dang', 'dang-tay', 'huy'].includes(k.trang_thai)) continue;
    try {
      if (k.trang_thai === 'len-lich' && k.buffer_post_id) {
        if (!xa) {
          await B.doiGioBai(k.buffer_post_id, gioMoi);
        } else {
          kenhBuffer ??= await B.cacKenh();
          const kb = kenhBuffer[k.kenh as B.Kenh];
          if (!kb) throw new Error(`Buffer chưa kết nối kênh ${k.kenh}.`);
          const p = await B.taoBai({ kenhId: kb.id, kenh: k.kenh, text: bai.caption, assetId: bai.buffer_asset_id, gio: gioMoi,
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

/** Đọc lại bài đã lên lịch trên Buffer: đăng xong → lưu link; lỗi → "Cần đăng tay" kèm lý do. */
export async function capNhat(db: SupabaseClient, ghi: (s: string) => void = () => {}): Promise<void> {
  const { data: ks } = await db.from('dang_bai_kenh').select('id, kenh, buffer_post_id, trang_thai').in('trang_thai', ['len-lich', 'nhap-buffer']);
  for (const k of ks ?? []) {
    if (!k.buffer_post_id) continue;
    const p = await B.docBai(k.buffer_post_id);
    if (!p) {
      await db.from('dang_bai_kenh').update({ trang_thai: 'loi', loi: 'Bài đã bị xóa trên Buffer.', updated_at: bayGio() }).eq('id', k.id);
      ghi(`  ${k.kenh} ${k.id}: bị xóa trên Buffer`);
    } else if (p.status === 'sent') {
      await db.from('dang_bai_kenh').update({ trang_thai: 'da-dang', da_dang_luc: p.sentAt ?? bayGio(), link: p.externalLink, loi: null, updated_at: bayGio() }).eq('id', k.id);
      ghi(`  ${k.kenh} ${k.id}: đã đăng`);
    } else if (p.status === 'error') {
      await db.from('dang_bai_kenh').update({ trang_thai: 'loi', loi: p.error?.message ?? 'Buffer báo lỗi khi đăng.', updated_at: bayGio() }).eq('id', k.id);
      ghi(`  ${k.kenh} ${k.id}: LỖI ${p.error?.message ?? ''}`);
    }
  }
}

/** Còn chỗ trên Buffer → lên lịch bài nháp gần giờ nhất: tạo bài lên lịch bằng video đã tải sẵn rồi xóa bài nháp. */
export async function dayHangCho(db: SupabaseClient, ghi: (s: string) => void = () => {}): Promise<number> {
  const { data: ks } = await db
    .from('dang_bai_kenh')
    .select('id, kenh, buffer_post_id, gio_dang, dang_bai!inner(id, ten, tieu_de, caption, buffer_asset_id, dai_giay, trang_thai)')
    .eq('trang_thai', 'nhap-buffer')
    .eq('dang_bai.trang_thai', 'da-duyet')
    .lte('gio_dang', new Date(Date.now() + CUA_SO_MS).toISOString())
    .order('gio_dang', { ascending: true });
  if (!ks?.length) return 0;
  const cho = await B.choTrong();
  ghi(`Buffer: ${cho.dangDung}/${cho.toiDa} chỗ đang dùng, ${ks.length} bài chờ lên lịch`);
  let con = cho.con;
  let da = 0;
  const kenhBuffer = await B.cacKenh();
  for (const k of ks as any[]) {
    if (con <= 0) { ghi('  hết chỗ — chờ lần sau'); break; }
    const bai = k.dang_bai;
    const kb = kenhBuffer[k.kenh as B.Kenh];
    const hen = new Date(k.gio_dang).getTime();
    const gio = new Date(Math.max(hen, Date.now() + 5 * 60_000));
    try {
      if (!kb) throw new Error(`Buffer chưa kết nối kênh ${k.kenh}.`);
      const p = await B.taoBai({ kenhId: kb.id, kenh: k.kenh, text: bai.caption, assetId: bai.buffer_asset_id, gio, daiGiay: bai.dai_giay, nhap: false,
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

const MOC = [1, 7, 30];

/** Số liệu bài đã đăng (31 ngày gần nhất) + chụp mốc 1 / 7 / 30 ngày sau khi đăng. */
export async function laySoLieu(db: SupabaseClient, ghi: (s: string) => void = () => {}): Promise<number> {
  const tu = new Date(Date.now() - 31 * 86400_000).toISOString();
  const { data: ks } = await db.from('dang_bai_kenh').select('id, kenh, buffer_post_id, da_dang_luc, so_lieu_moc')
    .eq('trang_thai', 'da-dang').not('buffer_post_id', 'is', null).gte('da_dang_luc', tu);
  let n = 0;
  for (const k of ks ?? []) {
    const p = await B.docBai(k.buffer_post_id, true).catch(() => null);
    if (!p?.metrics?.length) continue;
    const sl = Object.fromEntries(p.metrics.map((m) => [m.type, m.value]));
    const tuoi = (Date.now() - new Date(k.da_dang_luc).getTime()) / 86400_000;
    const moc = { ...(k.so_lieu_moc ?? {}) };
    for (const d of MOC) if (tuoi >= d - 0.5 && !moc[`${d}d`]) moc[`${d}d`] = sl;
    await db.from('dang_bai_kenh').update({ so_lieu: sl, so_lieu_moc: moc, so_lieu_luc: p.metricsUpdatedAt ?? bayGio(), link: p.externalLink ?? undefined }).eq('id', k.id);
    n++;
  }
  ghi(`Số liệu: cập nhật ${n} bài`);
  return n;
}
