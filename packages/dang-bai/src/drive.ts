/**
 * Link Google Drive → link tải thẳng (Buffer chỉ nhận link trả thẳng file video).
 * Đã thử 2026-12-06: drive.usercontent.google.com/download?...&confirm=t trả đúng video 576 MB, không dính trang "không quét được virus".
 * File phải chia sẻ "Bất kỳ ai có đường liên kết".
 */

export function maDrive(link: string): string | null {
  const s = link.trim();
  const m = s.match(/\/file\/d\/([\w-]{20,})/) ?? s.match(/[?&]id=([\w-]{20,})/) ?? s.match(/^([\w-]{25,})$/);
  return m?.[1] ?? null;
}

/** Link thư mục Drive ("…/drive/folders/<mã>" hoặc "…/drive/u/0/folders/<mã>") → mã thư mục. */
export function maThuMuc(link: string): string | null {
  return link.trim().match(/\/folders\/([\w-]{20,})/)?.[1] ?? null;
}

export const linkFile = (id: string) => `https://drive.google.com/file/d/${id}/view`;

export interface VideoTrongThuMuc { id: string; ten: string; link: string; sua: string }

/** Liệt kê video trong thư mục Drive chia sẻ "Bất kỳ ai có đường liên kết" (trang xem thư mục nhúng của Google, không cần khóa).
 *  Chỉ đọc lớp ngoài cùng (không vào thư mục con). Đã thử 2026-12-08 với thư mục công khai 5 file .mov. */
export async function timVideoThuMuc(link: string): Promise<{ ok: boolean; loi?: string; videos: VideoTrongThuMuc[] }> {
  const id = maThuMuc(link);
  if (!id) return { ok: false, loi: 'Không đọc được link thư mục Drive.', videos: [] };
  let html: string;
  try {
    const r = await fetch(`https://drive.google.com/embeddedfolderview?id=${id}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    if (r.status === 404) return { ok: false, loi: 'Drive báo không có thư mục này, hoặc thư mục chưa chia sẻ "Bất kỳ ai có đường liên kết".', videos: [] };
    if (!r.ok) return { ok: false, loi: `Drive không mở được thư mục (HTTP ${r.status}).`, videos: [] };
    html = await r.text();
  } catch (e) {
    return { ok: false, loi: `Không mở được thư mục Drive: ${(e as Error).message}`, videos: [] };
  }
  const giaiMa = (s: string) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const videos: VideoTrongThuMuc[] = [];
  for (const phan of html.split('class="flip-entry" id="entry-').slice(1)) {
    const ma = phan.match(/^([\w-]{20,})"/)?.[1];
    const ten = giaiMa(phan.match(/class="flip-entry-title">([^<]*)</)?.[1] ?? '');
    const laVideo = /\/type\/video\//.test(phan) || /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(ten);
    if (ma && laVideo && !/\/folders\//.test(phan.split('</a>')[0] ?? '')) {
      videos.push({ id: ma, ten, link: linkFile(ma), sua: phan.match(/flip-entry-last-modified"><div>([^<]*)</)?.[1] ?? '' });
    }
  }
  if (!videos.length) return { ok: false, loi: 'Thư mục không có file video nào (hoặc chưa chia sẻ "Bất kỳ ai có đường liên kết").', videos };
  return { ok: true, videos };
}

export const linkTaiThang = (id: string) => `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;

export interface KiemDrive {
  ok: boolean;
  loi?: string;
  url?: string;
  ten?: string;
  dungLuong?: number;
}

/** Hỏi Drive 1 byte đầu: có phải file video, nặng bao nhiêu, tên gì. Không tải cả file. */
export async function kiemLinkDrive(link: string): Promise<KiemDrive> {
  const id = maDrive(link);
  if (!id) return { ok: false, loi: 'Không đọc được link Drive (cần dạng https://drive.google.com/file/d/…/view).' };
  const url = linkTaiThang(id);
  let r: Response;
  try {
    // no-store: Next.js không giữ bản sao phản hồi; quá 15 giây thì báo lỗi thay vì treo nút Duyệt
    r = await fetch(url, { headers: { Range: 'bytes=0-0' }, redirect: 'follow', cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  } catch (e) {
    const het = (e as Error).name === 'TimeoutError';
    return { ok: false, loi: het ? 'Drive không phản hồi sau 15 giây — thử lại sau ít phút.' : `Không mở được link Drive: ${(e as Error).message}` };
  }
  const loai = r.headers.get('content-type') ?? '';
  // KHÔNG chờ đóng luồng: trong Next.js phản hồi có thể bị tách đôi, chờ đóng 1 nhánh sẽ treo mãi (lỗi duyệt bài 2026-12-07)
  void r.body?.cancel().catch(() => {});
  if (r.status === 404) return { ok: false, loi: 'Drive báo không có file này (link sai hoặc file đã xóa).' };
  if (!r.ok || loai.startsWith('text/html')) {
    return { ok: false, loi: 'Drive không cho tải file: mở chia sẻ "Bất kỳ ai có đường liên kết" cho video này rồi thử lại.' };
  }
  if (!loai.startsWith('video/') && loai !== 'application/octet-stream') {
    return { ok: false, loi: `File trên Drive không phải video (loại: ${loai}).` };
  }
  const tong = Number((r.headers.get('content-range') ?? '').split('/')[1]) || Number(r.headers.get('content-length')) || undefined;
  const ten = decodeURIComponent((r.headers.get('content-disposition') ?? '').match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i)?.[1] ?? '') || undefined;
  if (tong && tong > 1024 ** 3) return { ok: false, loi: `Video nặng ${(tong / 1024 ** 3).toFixed(2)} GB — Buffer chỉ nhận tối đa 1 GB, cần đăng tay.` };
  return { ok: true, url, ten, dungLuong: tong };
}
