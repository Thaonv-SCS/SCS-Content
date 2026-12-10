// Module Video (SCS Video Studio V3) — hằng số dùng chung giữa các trang.

export type TrangThai =
  | 'cho-tai-len' | 'moi' | 'dang-chuan-bi' | 'cho-duyet-dan-y' | 'cho-canh-tram' | 'canh-tram-xong' | 'dang-lam-the' | 'cho-duyet-the'
  | 'dang-dung' | 'cho-xem-nhap' | 'gop-y' | 'dang-sua' | 'xong' | 'loi' | 'huy';

/** Nhãn + ai đang phải làm ('may' = máy worker đang chạy, 'lam' = người làm, 'duyet' = người duyệt). */
export const TRANG_THAI: Record<TrangThai, { nhan: string; ai: 'may' | 'lam' | 'duyet' | 'xong' | 'loi' | 'huy' }> = {
  'huy': { nhan: 'Đã hủy', ai: 'huy' },
  'cho-tai-len': { nhan: 'Chờ tải file lên', ai: 'lam' },
  'moi': { nhan: 'Chờ máy nhận', ai: 'may' },
  'dang-chuan-bi': { nhan: 'Máy đang chuẩn bị + viết dàn ý', ai: 'may' },
  'cho-duyet-dan-y': { nhan: 'Chờ duyệt dàn ý', ai: 'lam' },
  'cho-canh-tram': { nhan: 'Chờ cảnh trám', ai: 'lam' },
  'canh-tram-xong': { nhan: 'Máy đang làm thẻ', ai: 'may' },
  'dang-lam-the': { nhan: 'Máy đang làm thẻ', ai: 'may' },
  'cho-duyet-the': { nhan: 'Chờ duyệt thẻ', ai: 'lam' },
  'dang-dung': { nhan: 'Máy đang dựng', ai: 'may' },
  'cho-xem-nhap': { nhan: 'Chờ xem bản nháp', ai: 'duyet' },
  'gop-y': { nhan: 'Máy đang sửa theo góp ý', ai: 'may' },
  'dang-sua': { nhan: 'Máy đang sửa theo góp ý', ai: 'may' },
  'xong': { nhan: 'Xong', ai: 'xong' },
  'loi': { nhan: 'Lỗi', ai: 'loi' },
};

/** Video phong cách Đồ họa dùng lại các bước, nhưng nội dung khác: dàn ý = kế hoạch cảnh, thẻ = hình mới. */
const NHAN_DO_HOA: Partial<Record<TrangThai, string>> = {
  'dang-chuan-bi': 'Máy đang viết kế hoạch cảnh',
  'cho-duyet-dan-y': 'Chờ duyệt kế hoạch cảnh',
  'canh-tram-xong': 'Máy đang làm giọng + vẽ hình',
  'dang-lam-the': 'Máy đang làm giọng + vẽ hình',
  'cho-duyet-the': 'Chờ duyệt hình mới',
};

/** Video phong cách Avatar: dàn ý = kế hoạch đoạn (cổng 1), bước thẻ = giọng + người nói HeyGen + bộ não làm thẻ. */
const NHAN_AVATAR: Partial<Record<TrangThai, string>> = {
  'dang-chuan-bi': 'Máy đang lập kế hoạch đoạn',
  'cho-duyet-dan-y': 'Chờ duyệt kế hoạch đoạn (cổng 1)',
  'canh-tram-xong': 'Máy đang làm giọng + người nói HeyGen',
  'dang-lam-the': 'Máy đang làm giọng + người nói + thẻ',
};

export const nhanTrangThai = (t: string, loai?: string | null) =>
  (loai === 'do-hoa' ? NHAN_DO_HOA[t as TrangThai] : loai === 'avatar' ? NHAN_AVATAR[t as TrangThai] : undefined)
  ?? TRANG_THAI[t as TrangThai]?.nhan ?? t;
export const mayDangLam = (t: string) => TRANG_THAI[t as TrangThai]?.ai === 'may';

/** Bước của "bộ não" mà mỗi video chọn được mô hình riêng (khớp bảng MO_HINH trong cong-cu/nao.py). */
export const BUOC = [
  { ma: 'kho-canh', ten: 'Xem kho cảnh', macDinh: 'claude-haiku-5-5' },
  { ma: 'dan-y', ten: 'Viết dàn ý', macDinh: 'claude-sonnet-5-5' },
  { ma: 'canh-tram', ten: 'Xem cảnh trám', macDinh: 'claude-sonnet-5-5' },
  { ma: 'the', ten: 'Làm thẻ đồ họa', macDinh: 'claude-sonnet-5-5' },
  { ma: 'ke-hoach', ten: 'Kế hoạch dựng', macDinh: 'claude-sonnet-5-5' },
  { ma: 'kiem-tra', ten: 'Tự kiểm tra khung hình', macDinh: 'claude-haiku-5-5' },
  { ma: 'sua', ten: 'Sửa theo góp ý', macDinh: 'claude-sonnet-5-5' },
] as const;

export const MO_HINH = [
  { ma: 'claude-haiku-5-5', ten: 'Haiku (rẻ nhất)' },
  { ma: 'claude-sonnet-5-5', ten: 'Sonnet (cân bằng)' },
  { ma: 'claude-opus-5-5', ten: 'Opus (mạnh, đắt)' },
] as const;

/** Chi phí ước tính ($/video, mức suy nghĩ "vừa") đo thật trên video Kelme 2,5 phút (2026-11-16). null = chưa thử. */
export const UOC_TINH: Record<string, Record<string, number | null>> = {
  'kho-canh': { 'claude-haiku-5-5': 0.01, 'claude-sonnet-5-5': 0.1, 'claude-opus-5-5': 0.2 },
  'dan-y': { 'claude-haiku-5-5': null, 'claude-sonnet-5-5': 0.16, 'claude-opus-5-5': 0.75 },
  'canh-tram': { 'claude-haiku-5-5': null, 'claude-sonnet-5-5': 0.28, 'claude-opus-5-5': 0.67 },
  'the': { 'claude-haiku-5-5': null, 'claude-sonnet-5-5': 0.12, 'claude-opus-5-5': 0.24 },
  'ke-hoach': { 'claude-haiku-5-5': null, 'claude-sonnet-5-5': 0.73, 'claude-opus-5-5': 1.78 },
  'kiem-tra': { 'claude-haiku-5-5': 0.01, 'claude-sonnet-5-5': 0.08, 'claude-opus-5-5': 0.2 },
  'sua': { 'claude-haiku-5-5': null, 'claude-sonnet-5-5': 0.15, 'claude-opus-5-5': 0.45 },
};

export const MAY_BAT_TRONG_PHUT = 2; // máy báo "đang bật" mỗi 30 giây; quá 2 phút không báo = coi như tắt

export function mayDangBat(lanCuoi: string | null) {
  return !!lanCuoi && Date.now() - new Date(lanCuoi).getTime() < MAY_BAT_TRONG_PHUT * 60_000;
}

export const usd = (n: number | null | undefined) => (n == null ? '—' : `$${Number(n).toFixed(2)}`);

/** 1 thư mục footage + các máy đang chứa nó (từ hàm video_lua_chon). */
/** Phong cách máy báo lên (loai 'do-hoa' = video toàn hình minh họa, không cần footage). */
export type PhongCach = { ten: string; rieng: boolean; loai?: string };

/** Nguồn lời đọc của video Đồ họa. */
export const NGUON_LOI = {
  'du-an': 'Kịch bản của Dự án video',
  'kich-ban': 'Dán kịch bản có sẵn',
  'y-tuong': 'Gõ ý tưởng, AI viết lời',
  'file': 'Theo file chuẩn bị sẵn (ghi âm hoặc kich-ban.txt)',
} as const;
export type NguonLoi = keyof typeof NGUON_LOI;

/** Tên file an toàn cho kho lưu trữ: bỏ dấu tiếng Việt + ký tự lạ. */
export function tenAnToan(ten: string) {
  return ten.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^\w.\-]+/g, '-').replace(/-+/g, '-');
}

export type Footage = { ten: string; o_dau: { may: string; bat: boolean }[]; bat: boolean };

/** Nút "Tạo cover" gửi chuỗi này vào ô góp ý cover → máy dựng hiểu là "làm cover mới", không phải góp ý. */
export const TAO_COVER = '@tao-cover';

// ───────────── Phong cách Avatar (A5) ─────────────
/** Kiểu chữ video Avatar (thong-so.json phu_de_kieu). */
export const KIEU_CHU_AVATAR = {
  hop: 'Phụ đề hộp đen chạy theo lời + tiêu đề lớn',
  chay: 'Phụ đề chạy chữ to (kiểu Cơ bản) + tiêu đề lớn',
  khong: 'Không phụ đề, chỉ tiêu đề lớn',
} as const;
export type KieuChuAvatar = keyof typeof KIEU_CHU_AVATAR;

/** Nguồn lời video Avatar (không có "theo file": giọng luôn do HeyGen đọc). */
export const NGUON_LOI_AVATAR = {
  'du-an': 'Kịch bản của Dự án video',
  'kich-ban': 'Dán kịch bản có sẵn (mỗi đoạn văn = 1 đoạn)',
  'y-tuong': 'Gõ ý tưởng, AI viết lời',
} as const;
export type NguonLoiAvatar = keyof typeof NGUON_LOI_AVATAR;

/** Máy gửi lên ở cổng 1 (sự kiện "doan-avatar"). */
export type DoanAvatar = {
  id: string; loai: 'nguoi-noi' | 'tram'; look: string; loi: string; tieu_de: string; tram_du_kien: string;
  giay: number; da_co: boolean;
};
/** engine: các engine HeyGen look này làm được (máy hỏi HeyGen). */
export type LookAvatar = { ten: string; mo_ta: string; cam_giay: string; anh: string; engine?: string[] };
/** Engine HeyGen cho chọn ở cổng 1 (máy tự lấy từ HeyGen — có engine mới thì tự hiện). da_do = giá đã đo thật. */
export type EngineAvatar = { ma: string; ten: string; usd_moi_giay: number; da_do: boolean; mac_dinh: boolean };
export type Cong1Avatar = {
  doan: DoanAvatar[]; look: Record<string, LookAvatar>; usd_moi_giay: number; tran_usd: number; kieu_chu?: string; ghi_chu?: string;
  engine?: string; engines?: EngineAvatar[];
};
/** Chủ shop sửa ở cổng 1: {id đoạn: {look?, loai?, loi?}}. */
export type SuaAvatar = Record<string, { look?: string; loai?: 'nguoi-noi' | 'tram'; loi?: string }>;

const CHU_MOI_GIAY = 4.3;

/** Ước tính tiền HeyGen nếu duyệt với các chỗ sửa: đoạn người nói đã có clip + không đổi look / lời thì không tốn.
 *  Đổi engine → làm lại MỌI đoạn người nói, tính theo giá engine mới. */
export function uocTienAvatar(c: Cong1Avatar, sua: SuaAvatar, engine?: string): { usd: number; giayLam: number; giayNguoiNoi: number; giayTong: number; usdMoiGiay: number } {
  const doiEngine = !!engine && !!c.engine && engine !== c.engine;
  const usdMoiGiay = (engine && c.engines?.find((e) => e.ma === engine)?.usd_moi_giay) || c.usd_moi_giay;
  let giayLam = 0, giayNguoiNoi = 0, giayTong = 0;
  for (const d of c.doan) {
    const x = sua[d.id] ?? {};
    const loai = x.loai ?? d.loai;
    const loiMoi = x.loi != null && x.loi.trim() !== d.loi.trim();
    const giay = loiMoi ? x.loi!.trim().split(/\s+/).length / CHU_MOI_GIAY : d.giay;
    giayTong += giay;
    if (loai !== 'nguoi-noi') continue;
    giayNguoiNoi += giay;
    const doi = loai !== d.loai || (x.look != null && x.look !== d.look) || loiMoi;
    if (!d.da_co || doi || doiEngine) giayLam += giay;
  }
  return { usd: Math.round(giayLam * usdMoiGiay * 100) / 100, giayLam, giayNguoiNoi, giayTong, usdMoiGiay };
}
