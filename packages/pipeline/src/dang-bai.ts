/**
 * Hàng chờ Đăng bài — Netlify gọi chạy 2 giờ / lần (:20 giờ chẵn UTC = 7:20, 9:20 … giờ VN), dùng service key.
 * TIẾT KIỆM LƯỢT GỌI BUFFER (gói miễn phí 3.000 lượt / 30 ngày — hết ngày 18/12/2026 vì hỏi từng bài):
 *   - Ban ngày (8h–21h VN): làm mới bản lưu bài Buffer cho trang Đăng bài (4 giờ / lần) → cập nhật bài đã tới giờ
 *     (dùng luôn danh sách vừa lấy) → đẩy hàng chờ.
 *   - Ban đêm (21h–8h, chủ shop không thao tác): KHÔNG gọi Buffer, trừ khi có bài hẹn trước 8h sáng chưa lên lịch.
 *   - 8h sáng (lượt 9:20 — hoặc chạy tay với --so-lieu): số liệu bài tròn 7 ngày.
 *   Không có việc thì không gọi Buffer (kiểm tra cơ sở dữ liệu trước).
 * Ghi lần chạy gần nhất vào settings.dang_bai_lan_chay (trang Đăng bài hiện ra).
 */
import { capNhat, chuanBi, dayHangCho, lamMoiBanLuu, laySoLieu } from '@app/dang-bai';
import { getDb } from './db.ts';

const db = getDb();
if (!db) throw new Error('Cần SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');

const gioVN = (new Date().getUTCHours() + 7) % 24;
const dem = gioVN >= 21 || gioVN < 8;
/** 8h sáng VN gần nhất phía trước (ban đêm chỉ đẩy bài hẹn trước mốc này). */
const tamSang = (() => {
  const vn = new Date(Date.now() + 7 * 3600_000);
  const t = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), 8) - 7 * 3600_000;
  return new Date(t > Date.now() ? t : t + 86400_000);
})();
const nhatKy: string[] = [];
const ghi = (s: string) => { console.log(s); nhatKy.push(s); };
let loi: string | null = null;

try {
  if (dem) {
    ghi(`Ban đêm (${gioVN}h VN): không cập nhật — chỉ đẩy bài hẹn trước 8h sáng`);
  } else {
    ghi('0) Bản lưu bài trên Buffer');
    const ds = await lamMoiBanLuu(db, ghi);
    ghi('1) Cập nhật bài đã tới giờ');
    await capNhat(db, ghi, ds ?? undefined);
  }

  ghi('2) Bài kẹt ở bước chuẩn bị');
  const { data: ket } = await db.from('dang_bai_kenh').select('dang_bai_id, updated_at, dang_bai!inner(viec, trang_thai)')
    .eq('trang_thai', 'cho-chuan-bi').eq('dang_bai.trang_thai', 'da-duyet').eq('dang_bai.viec', 'idle')
    .lt('updated_at', new Date(Date.now() - 20 * 60_000).toISOString());
  for (const id of new Set((ket ?? []).map((k) => k.dang_bai_id))) {
    ghi(`  chuẩn bị lại ${id}`);
    await chuanBi(db, id);
  }
  // việc nền chết giữa chừng để lại cờ "đang chạy" quá 30 phút → gỡ cờ
  await db.from('dang_bai').update({ viec: 'idle' }).eq('viec', 'dang-chay').lt('viec_luc', new Date(Date.now() - 30 * 60_000).toISOString());

  ghi('3) Đẩy hàng chờ');
  const n = await dayHangCho(db, ghi, dem ? tamSang : undefined);
  ghi(`  → lên lịch ${n} bài`);

  if (process.argv.includes('--so-lieu') || (gioVN >= 8 && gioVN < 10)) {
    ghi('4) Số liệu sau đăng');
    await laySoLieu(db, ghi);
  }
} catch (e) {
  loi = (e as Error).message;
  ghi(`LỖI: ${loi}`);
}

await db.from('settings').upsert({ key: 'dang_bai_lan_chay', value: { luc: new Date().toISOString(), loi, nhat_ky: nhatKy.slice(-40) } });
if (loi) process.exit(1);
