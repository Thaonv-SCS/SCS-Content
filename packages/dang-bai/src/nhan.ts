/** Tên + màu trạng thái từng kênh (dùng cả ở trình duyệt: file này không import gì). */
export const TRANG_THAI_KENH: Record<string, { ten: string; lop: string }> = {
  'cho-chuan-bi': { ten: 'Đang tải video lên Buffer', lop: 'meta' },
  'nhap-buffer': { ten: 'Chờ lên lịch (nháp trên Buffer)', lop: 'meta' },
  'len-lich': { ten: 'Đã lên lịch', lop: 'on' },
  'da-dang': { ten: 'Đã đăng', lop: 'on' },
  loi: { ten: 'Lỗi — cần đăng tay', lop: 'warn' },
  'dang-tay': { ten: 'Đã đăng tay', lop: 'on' },
  huy: { ten: 'Bỏ', lop: 'off' },
};
export const trangThaiKenh = (t: string) => TRANG_THAI_KENH[t] ?? { ten: t, lop: '' };

export const TEN_KENH: Record<string, string> = { facebook: 'Facebook', tiktok: 'TikTok', instagram: 'Instagram' };
export const KY_HIEU_KENH: Record<string, string> = { facebook: 'FB', tiktok: 'TT', instagram: 'IG' };

/** Biểu tượng trên lịch (chủ shop chốt 2026-12-08): ✅ đã đăng · ⏰ đã lên lịch · 📝 nháp · ❌ lỗi · ⏳ đang tải video lên Buffer. */
export const BIEU_TUONG_KENH: Record<string, string> = {
  'da-dang': '✅', 'dang-tay': '✅', 'len-lich': '⏰', 'nhap-buffer': '📝', soan: '📝', loi: '❌', 'cho-chuan-bi': '⏳', huy: '—',
};
export const bieuTuongKenh = (t: string) => BIEU_TUONG_KENH[t] ?? '📝';
