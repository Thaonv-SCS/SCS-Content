/**
 * Hàng chờ Đăng bài — GitHub Actions chạy mỗi 2 giờ (.github/workflows/dang-bai.yml), dùng service key.
 *   1. Đọc lại bài đã lên lịch trên Buffer → đã đăng / lỗi
 *   2. Bài duyệt rồi mà chưa chuẩn bị xong (máy chủ Netlify bị ngắt giữa chừng) → chuẩn bị lại
 *   3. Còn chỗ trên Buffer → lên lịch bài gần giờ nhất
 *   4. Lần chạy lúc 7h sáng (giờ VN) hoặc chạy tay với --so-lieu: lấy số liệu bài đã đăng
 * Ghi lần chạy gần nhất vào settings.dang_bai_lan_chay (trang Đăng bài hiện ra).
 */
import { capNhat, chuanBi, dayHangCho, laySoLieu } from '@app/dang-bai';
import { getDb } from './db.ts';

const db = getDb();
if (!db) throw new Error('Cần SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');

const nhatKy: string[] = [];
const ghi = (s: string) => { console.log(s); nhatKy.push(s); };
let loi: string | null = null;

try {
  ghi('1) Cập nhật bài đã lên lịch');
  await capNhat(db, ghi);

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
  const n = await dayHangCho(db, ghi);
  ghi(`  → lên lịch ${n} bài`);

  if (process.argv.includes('--so-lieu') || new Date().getUTCHours() === 0) {
    ghi('4) Số liệu sau đăng');
    await laySoLieu(db, ghi);
  }
} catch (e) {
  loi = (e as Error).message;
  ghi(`LỖI: ${loi}`);
}

await db.from('settings').upsert({ key: 'dang_bai_lan_chay', value: { luc: new Date().toISOString(), loi, nhat_ky: nhatKy.slice(-40) } });
if (loi) process.exit(1);
