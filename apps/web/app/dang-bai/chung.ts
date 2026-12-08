// Dùng được cả ở trình duyệt (không kéo SDK / khóa Buffer vào): chỉ import file nhãn thuần.
export { TRANG_THAI_KENH, trangThaiKenh, TEN_KENH, KY_HIEU_KENH, bieuTuongKenh } from '@app/dang-bai/src/nhan.ts';

export const KENH_GIAO_DIEN = [
  { ma: 'facebook', ten: 'Facebook' },
  { ma: 'tiktok', ten: 'TikTok' },
  { ma: 'instagram', ten: 'Instagram' },
];

const TZ = 'Asia/Ho_Chi_Minh';
/** "2026-12-08" theo giờ VN */
export const ngayVN = (d: Date | string) => new Date(d).toLocaleDateString('sv-SE', { timeZone: TZ });
export const gioPhutVN = (d: Date | string) => new Date(d).toLocaleTimeString('vi-VN', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
export const thuNgayVN = (d: Date | string) => new Date(d).toLocaleDateString('vi-VN', { timeZone: TZ, weekday: 'short', day: '2-digit', month: '2-digit' });

/** Thứ hai đầu tuần (giờ VN) của ngày "YYYY-MM-DD" */
export function dauTuan(ngay: string): string {
  const d = new Date(`${ngay}T00:00:00+07:00`);
  const thu = (new Date(d.getTime() + 7 * 3600_000).getUTCDay() + 6) % 7; // 0 = thứ hai
  return ngayVN(new Date(d.getTime() - thu * 86400_000));
}
export const congNgay = (ngay: string, n: number) => ngayVN(new Date(new Date(`${ngay}T12:00:00+07:00`).getTime() + n * 86400_000));
export const dauNgayISO = (ngay: string) => new Date(`${ngay}T00:00:00+07:00`).toISOString();

export const SO_LIEU: { ma: string; ten: string }[] = [
  { ma: 'views', ten: 'Lượt xem' },
  { ma: 'reach', ten: 'Tiếp cận' },
  { ma: 'reactions', ten: 'Cảm xúc' },
  { ma: 'comments', ten: 'Bình luận' },
  { ma: 'shares', ten: 'Chia sẻ' },
  { ma: 'saves', ten: 'Lưu' },
  { ma: 'averageTimeWatched', ten: 'Xem TB (giây)' },
  { ma: 'engagementRate', ten: 'Tương tác %' },
];
