/**
 * Nói chuyện với Buffer (https://developers.buffer.com). Khóa cá nhân BUFFER_API_KEY chỉ nằm ở máy chủ
 * (Netlify / GitHub Actions / .env) — KHÔNG BAO GIỜ đưa ra trình duyệt.
 * Đã thử thật 2026-12-06: tải video 576 MB từ link Drive (19s), tạo bài nháp, đọc số liệu (docs/KE-HOACH-DANG-BAI.md).
 */

const API = 'https://api.buffer.com';
const UPLOAD_URL = 'https://uploads.buffer.com/uploads/url';

export type Kenh = 'facebook' | 'tiktok' | 'instagram';
export const KENH: { ma: Kenh; ten: string }[] = [
  { ma: 'facebook', ten: 'Facebook' },
  { ma: 'tiktok', ten: 'TikTok' },
  { ma: 'instagram', ten: 'Instagram' },
];

/** Facebook: video dài hơn mức này đăng dạng bài video thường (chủ shop chốt 2026-12-06: 4 phút), ngắn hơn đăng Reel. */
export const FB_VIDEO_THUONG_GIAY = 240;

function khoa(): string {
  const k = process.env.BUFFER_API_KEY?.trim();
  if (!k) throw new Error('Máy chủ chưa có BUFFER_API_KEY (khóa Buffer) — admin thêm vào cấu hình Netlify / GitHub.');
  return k;
}

export class LoiBuffer extends Error {}

/** Gửi 1 truy vấn GraphQL. Lỗi mạng / lỗi Buffer → LoiBuffer với lời dễ hiểu. */
export async function goi<T = any>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch(API, {
    method: 'POST',
    headers: { Authorization: `Bearer ${khoa()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (r.status === 401) throw new LoiBuffer('Khóa Buffer sai hoặc đã bị xóa (HTTP 401).');
  if (r.status === 429) throw new LoiBuffer(`Buffer báo gọi quá nhiều lần, chờ ${r.headers.get('retry-after') ?? '?'} giây rồi thử lại.`);
  const j = (await r.json().catch(() => null)) as { data?: T; errors?: { message: string }[] } | null;
  if (!r.ok || !j) throw new LoiBuffer(`Buffer lỗi HTTP ${r.status}`);
  if (j.errors?.length) throw new LoiBuffer(`Buffer: ${j.errors.map((e) => e.message).join('; ')}`);
  return j.data as T;
}

// GIỚI HẠN LƯỢT GỌI (gói miễn phí, tính chung mọi khóa + MCP của tài khoản): 150 / 15 phút, 600 / ngày, 3.000 / 30 ngày.
// 18/12/2026 hết lượt 30 ngày (hỏi từng bài một) → mọi chỗ gọi Buffer phải gộp: 1 lượt lấy cả danh sách, nhớ sẵn mã tổ chức / kênh.

export type CacKenh = Partial<Record<Kenh, { id: string; ten: string; tamDung: boolean }>>;
let _org: string | null = null;
let _kenh: CacKenh | null = null;

/** Nạp sẵn mã tổ chức + kênh (lưu trong cơ sở dữ liệu) → khỏi hỏi Buffer. */
export function napBoNho(o: { org?: string | null; kenh?: CacKenh | null }): void {
  if (o.org) _org = o.org;
  if (o.kenh && Object.keys(o.kenh).length) _kenh = o.kenh;
}

/** Tài khoản Buffer của shop có 1 tổ chức ("My organization"). */
export async function toChuc(): Promise<string> {
  if (_org) return _org;
  const d = await goi<{ account: { organizations: { id: string }[] } }>('query { account { organizations { id } } }');
  _org = d.account.organizations[0]?.id ?? null;
  if (!_org) throw new LoiBuffer('Tài khoản Buffer chưa có tổ chức nào.');
  return _org;
}

/** Kênh đang kết nối: {facebook: id, tiktok: id, instagram: id} (lấy kênh đầu tiên mỗi loại). moi=true: hỏi lại Buffer. */
export async function cacKenh(moi = false): Promise<CacKenh> {
  if (_kenh && !moi) return _kenh;
  const d = await goi<{ channels: { id: string; name: string; service: string; isQueuePaused: boolean }[] }>(
    'query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name service isQueuePaused } }',
    { o: await toChuc() },
  );
  const ra: CacKenh = {};
  for (const c of d.channels) {
    const k = c.service as Kenh;
    if (KENH.some((x) => x.ma === k) && !ra[k]) ra[k] = { id: c.id, ten: c.name, tamDung: c.isQueuePaused };
  }
  _kenh = ra;
  return ra;
}

/** Chỗ lên lịch: gói miễn phí tối đa 10 bài CHO CẢ TÀI KHOẢN (mọi kênh cộng lại). Bài nháp không tính. 1 lượt gọi. */
export async function choTrong(): Promise<{ toiDa: number; dangDung: number; con: number }> {
  const o = await toChuc();
  const d: any = await goi(
    `query($o: OrganizationId!) { account { organizations { id limits { scheduledPosts } } }
      posts(first: 100, input: { organizationId: $o, filter: { status: [scheduled] } }) { edges { node { id } } } }`,
    { o },
  );
  const toiDa = d.account.organizations.find((x: any) => x.id === o)?.limits.scheduledPosts ?? 10;
  const dangDung = d.posts.edges.length;
  return { toiDa, dangDung, con: Math.max(toiDa - dangDung, 0) };
}

export interface TaiSan {
  id: string;
  status: 'ready' | 'processing' | 'failed';
  size: number;
  video?: { durationMs: number; width: number; height: number };
}

/** Buffer tự tải file từ 1 link công khai (link tải thẳng của Drive / link ký tạm của kho Supabase), chờ xử lý xong. */
async function taiTuLink(url: string, ten: string, loai: 'video' | 'ảnh', choGiay: number): Promise<TaiSan> {
  const r = await fetch(UPLOAD_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${khoa()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, metadata: { name: ten, organizationId: await toChuc() } }),
  });
  const chu = await r.text();
  if (!r.ok) {
    const ly = { 413: `${loai} quá nặng`, 415: `không phải file ${loai} Buffer nhận`, 422: `${loai} hỏng / Buffer không xử lý được` }[r.status];
    throw new LoiBuffer(`Buffer không tải được ${loai}${ly ? `: ${ly}` : ''} (HTTP ${r.status}) ${chu.slice(0, 200)}`);
  }
  let ts = JSON.parse(chu) as TaiSan;
  const nhip = loai === 'video' ? 10_000 : 2_000;
  for (let i = 0; ts.status === 'processing' && i < (choGiay * 1000) / nhip; i++) {
    await new Promise((ok) => setTimeout(ok, nhip));
    const d: any = await goi(
      'query($o: OrganizationId!, $id: AssetId!) { assets(input: { organizationId: $o, ids: [$id] }) { edges { node { id status } } } }',
      { o: await toChuc(), id: ts.id },
    );
    ts = { ...ts, status: d.assets.edges[0]?.node.status ?? ts.status };
  }
  if (ts.status === 'failed') throw new LoiBuffer(`Buffer xử lý ${loai} thất bại (file hỏng hoặc định dạng lạ).`);
  if (ts.status !== 'ready') throw new LoiBuffer(`Buffer xử lý ${loai} quá lâu — thử lại sau.`);
  return ts;
}

/** Video từ link Drive (tối đa 1 GB), chờ tối đa ~8 phút. */
export const taiVideoTuLink = (url: string, ten: string) => taiTuLink(url, ten, 'video', 480);
/** Ảnh từ link ký tạm của kho "dang-bai-anh" (thử thật 2026-12-15: ảnh 1080px ~200 KB xong trong ~2,5 giây). */
export const taiAnhTuLink = (url: string, ten: string) => taiTuLink(url, ten, 'ảnh', 120);

/** Bài ảnh: tối đa 10 ảnh (Instagram carousel giới hạn 10). Chỉ Facebook + Instagram (chủ shop chốt 2026-12-15). */
export const TOI_DA_ANH = 10;
export const KENH_ANH: Kenh[] = ['facebook', 'instagram'];

/** Thông tin riêng từng mạng: Facebook Reel / bài video thường (dài > 4 phút), Instagram Reel. */
export function metadataKenh(kenh: Kenh, daiGiay: number | null | undefined, laAnh = false) {
  if (laAnh) {
    if (kenh === 'facebook') return { kieu: 'anh', metadata: { facebook: { type: 'post' } } };
    if (kenh === 'instagram') return { kieu: 'anh', metadata: { instagram: { type: 'post', shouldShareToFeed: true } } };
    return { kieu: 'anh', metadata: undefined };
  }
  if (kenh === 'facebook') return { kieu: (daiGiay ?? 0) > FB_VIDEO_THUONG_GIAY ? 'post' : 'reel', metadata: { facebook: { type: (daiGiay ?? 0) > FB_VIDEO_THUONG_GIAY ? 'post' : 'reel' } } };
  if (kenh === 'instagram') return { kieu: 'reel', metadata: { instagram: { type: 'reel', shouldShareToFeed: true } } };
  return { kieu: 'video', metadata: undefined };
}

/** Tiêu đề video (Facebook hiện ở thư viện video / tab Video của trang; để trống thì FB ghi "Untitled video"):
 *  tiêu đề chủ shop tự nhập khi soạn; không nhập thì câu mở đầu caption (bỏ hashtag, tối đa 100 ký tự, cắt ở chỗ hết từ);
 *  caption trống thì lấy tên bài. */
export function tieuDeVideo(caption: string | null | undefined, ten: string | null | undefined, tuNhap?: string | null): string {
  const nhap = (tuNhap ?? '').replace(/\s+/g, ' ').trim();
  if (nhap) return nhap.slice(0, 255);
  const dong = (caption ?? '').split(/\r?\n/).map((x) => x.replace(/#[^\s#]+/g, '').replace(/\s+/g, ' ').trim()).find((x) => x.length >= 3);
  const t = (dong || ten || '').trim();
  if (t.length <= 100) return t;
  const cat = t.slice(0, 100);
  const het = cat.lastIndexOf(' ');
  return `${(het > 60 ? cat.slice(0, het) : cat.slice(0, 99)).replace(/[\s,;:–-]+$/, '')}…`;
}

const KQ_BAI = `__typename ... on PostActionSuccess { post { id status dueAt } } ... on MutationError { message }`;

/** Tạo bài trên Buffer. nhap=true: bài nháp (không chiếm chỗ); false: lên lịch đăng tự động đúng giờ.
 *  Bài video: assetId; bài ảnh: anhIds (đúng thứ tự đăng, assetId bỏ trống). */
export async function taoBai(o: {
  kenhId: string; kenh: Kenh; text: string; assetId?: string | null; anhIds?: string[]; gio: Date; daiGiay?: number | null; nhap: boolean; tieuDe?: string;
}): Promise<{ id: string; status: string }> {
  const laAnh = !!o.anhIds?.length;
  const { metadata } = metadataKenh(o.kenh, o.daiGiay, laAnh);
  const assets = laAnh
    ? o.anhIds!.map((id) => ({ image: { id, metadata: { altText: 'Giày bóng đá Soccerstore.vn' } } }))
    // tiêu đề video chỉ gửi cho Facebook (TikTok / Instagram không dùng)
    : [{ video: { id: o.assetId, ...(o.tieuDe && o.kenh === 'facebook' ? { metadata: { title: o.tieuDe } } : {}) } }];
  const d: any = await goi(`mutation($input: CreatePostInput!) { createPost(input: $input) { ${KQ_BAI} } }`, {
    input: {
      channelId: o.kenhId,
      text: o.text,
      schedulingType: 'automatic',
      mode: 'customScheduled',
      dueAt: o.gio.toISOString(),
      saveToDraft: o.nhap,
      assets,
      ...(metadata ? { metadata } : {}),
    },
  });
  const kq = d.createPost;
  if (kq.__typename !== 'PostActionSuccess') throw new LoiBuffer(kq.message || `Buffer từ chối tạo bài (${kq.__typename})`);
  return kq.post;
}

/** Đổi giờ đăng của bài đã lên lịch trên Buffer (giữ nguyên video, caption). */
export async function doiGioBai(id: string, gio: Date): Promise<{ id: string; status: string; dueAt: string }> {
  const d: any = await goi(`mutation($input: EditPostInput!) { editPost(input: $input) { ${KQ_BAI} } }`, {
    input: { id, dueAt: gio.toISOString(), mode: 'customScheduled', schedulingType: 'automatic' },
  });
  const kq = d.editPost;
  if (kq.__typename !== 'PostActionSuccess') throw new LoiBuffer(kq.message || `Buffer từ chối đổi giờ (${kq.__typename})`);
  return kq.post;
}

export async function xoaBai(id: string): Promise<void> {
  const d: any = await goi(`mutation($id: PostId!) { deletePost(input: { id: $id }) { __typename ... on MutationError { message } } }`, { id });
  const kq = d.deletePost;
  // bài đã không còn (bị xóa tay trên Buffer) coi như xóa xong
  if (kq?.__typename !== 'DeletePostSuccess' && !/not found/i.test(kq?.message ?? '')) {
    throw new LoiBuffer(kq?.message || 'Buffer không xóa được bài');
  }
}

export interface TinhTrangBai {
  id: string;
  status: string; // draft | scheduled | sending | sent | error | needs_approval
  dueAt: string | null;
  sentAt: string | null;
  externalLink: string | null;
  error: { message: string } | null;
  metrics: { type: string; value: number }[] | null;
  metricsUpdatedAt: string | null;
}

/** Đọc lại 1 bài. null = bài không còn trên Buffer (bị xóa). */
export async function docBai(id: string, soLieu = false): Promise<TinhTrangBai | null> {
  try {
    const d: any = await goi(
      `query($id: PostId!) { post(input: { id: $id }) { id status dueAt sentAt externalLink error { message }
        ${soLieu ? 'metrics { type value } metricsUpdatedAt' : ''} } }`,
      { id },
    );
    return d.post ?? null;
  } catch (e) {
    if (e instanceof LoiBuffer && /not found|không tìm/i.test(e.message)) return null;
    throw e;
  }
}

/** Một bài trên kênh (mọi nguồn: app, tạo tay trong Buffer, đăng tay thẳng trên nền tảng — Buffer tự chép về). */
export interface BaiKenh {
  id: string;
  kenh: Kenh;
  luc: string; // giờ đã đăng (hoặc giờ hẹn nếu chưa đăng)
  trangThai: string; // sent | scheduled | sending | error
  tay: boolean; // true = đăng thẳng trên nền tảng (via network)
  kieu: string | null; // post | reel | story (FB / IG); TikTok không có
  loai: 'video' | 'anh' | 'nhieu-anh' | 'chu';
  soAnh: number;
  link: string | null;
  chu: string;
  loi?: string | null; // lý do Buffer báo lỗi (trangThai = error)
  soLieu?: Record<string, number> | null; // chỉ khi gọi với soLieu = true
  soLieuLuc?: string | null;
}

/** Mọi bài (trừ nháp) có giờ hẹn trong [tu, den) — 1 lượt gọi / 100 bài. soLieu = kèm lượt xem, thích… */
export async function baiTrongKhoang(tu: Date, den: Date, o: { soLieu?: boolean; trangThai?: string[] } = {}): Promise<BaiKenh[]> {
  const org = await toChuc();
  const ds: BaiKenh[] = [];
  const tt = (o.trangThai ?? ['sent', 'scheduled', 'sending', 'error']).join(', ');
  let sau: string | null = null;
  for (let i = 0; i < 15; i++) {
    const d: any = await goi(
      `query($o: OrganizationId!, $sau: String, $tu: DateTime!, $den: DateTime!) {
        posts(first: 100, after: $sau, input: { organizationId: $o, filter: { status: [${tt}], dueAt: { start: $tu, end: $den } } }) {
          edges { node { id status via dueAt sentAt channelService externalLink text error { message }
            ${o.soLieu ? 'metrics { type value } metricsUpdatedAt' : ''}
            assets { type } metadata { __typename ... on FacebookPostMetadata { type } ... on InstagramPostMetadata { type } } } }
          pageInfo { hasNextPage endCursor } } }`,
      { o: org, sau, tu: tu.toISOString(), den: den.toISOString() },
    );
    for (const { node: n } of d.posts.edges) {
      if (!KENH.some((k) => k.ma === n.channelService)) continue;
      const anh = (n.assets ?? []).filter((a: any) => a.type === 'image').length;
      const video = (n.assets ?? []).some((a: any) => a.type === 'video');
      ds.push({
        id: n.id, kenh: n.channelService, luc: n.sentAt ?? n.dueAt, trangThai: n.status, tay: n.via === 'network',
        kieu: n.metadata?.type ?? null, loai: video ? 'video' : anh > 1 ? 'nhieu-anh' : anh ? 'anh' : 'chu', soAnh: anh,
        link: n.externalLink ?? null, chu: n.text ?? '', loi: n.error?.message ?? null,
        ...(o.soLieu ? {
          soLieu: n.metrics?.length ? Object.fromEntries(n.metrics.map((m: any) => [m.type, m.value])) : null,
          soLieuLuc: n.metricsUpdatedAt ?? null,
        } : {}),
      });
    }
    if (!d.posts.pageInfo?.hasNextPage) break;
    sau = d.posts.pageInfo.endCursor;
  }
  ds.sort((a, b) => a.luc.localeCompare(b.luc));
  return ds;
}
