/**
 * Kho Đồ họa trên GitHub (chủ shop chốt 2026-12-08): nhánh "kho-do-hoa" của repo máy dựng.
 *   kho-hinh/<tên>.png + .json   hình minh họa (mô tả, nhãn, điểm neo)
 *   nhan-vat/p_<tư thế>*.png + tu-the.json   nhân vật
 *   _nho/<kho-hinh|nhan-vat>/<tên>.jpg   ảnh nhỏ (máy dựng tự làm)
 * App đọc / sửa nhãn / xóa qua GitHub API; máy dựng tự tải bản mới về mỗi 10 phút.
 * Khóa: GITHUB_KHO_TOKEN (fine-grained, quyền Contents đọc + ghi repo máy dựng) — chỉ ở máy chủ, KHÔNG đưa ra trình duyệt.
 */
const REPO = () => process.env.GITHUB_KHO_REPO?.trim() || 'Thaonv-SCS/SCS-Video-Studio';
export const NHANH_KHO = 'kho-do-hoa';
/** 4 tư thế gốc của nhân vật: không cho xóa. */
export const TU_THE_GOC = ['chi', 'giang', 'like', 'dau'];

export class LoiKho extends Error {}

function khoa(): string {
  const k = (process.env.GITHUB_KHO_TOKEN || process.env.GITHUB_TOKEN)?.trim();
  if (!k) throw new LoiKho('Máy chủ chưa có GITHUB_KHO_TOKEN (chìa khóa GitHub cho kho hình) — admin thêm vào Netlify.');
  return k;
}

async function gh(duong: string, init: RequestInit = {}): Promise<Response> {
  const r = await fetch(`https://api.github.com${duong}`, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${khoa()}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(init.headers ?? {}) },
  });
  if (r.status === 401) throw new LoiKho('Chìa khóa GitHub của kho sai hoặc hết hạn (HTTP 401) — admin tạo chìa mới.');
  if (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') throw new LoiKho('GitHub báo gọi quá nhiều, thử lại sau ít phút.');
  return r;
}

export interface HinhKho {
  ten: string;
  mo_ta: string;
  /** hình hợp ngữ cảnh nào — AI các video sau đọc để dùng lại đúng chỗ */
  dung_khi: string;
  nhan: string[];
  san_pham: string;
  neo: Record<string, [number, number]>;
  nguon: string;
  ngay: string;
  /** mã phiên bản file .json / .png trên GitHub (để sửa / xóa) */
  sha_json: string | null;
  sha_png: string;
}

export interface TuThe { ten: string; mo_ta: string; dung_khi: string; files: { ten: string; sha: string }[]; goc: boolean }

type Muc = { name: string; oid: string; object: { text?: string | null } | null };

/** Đọc cả kho trong 1 lần gọi (GraphQL lấy luôn nội dung các file .json). */
export async function docKho(): Promise<{ hinh: HinhKho[]; tuThe: TuThe[]; hoSo: boolean }> {
  const [chu, ten] = REPO().split('/');
  const q = `query($o: String!, $n: String!, $h: String!, $v: String!) { repository(owner: $o, name: $n) {
    h: object(expression: $h) { ... on Tree { entries { name oid object { ... on Blob { text } } } } }
    v: object(expression: $v) { ... on Tree { entries { name oid object { ... on Blob { text } } } } } } }`;
  const r = await gh('/graphql', {
    method: 'POST',
    body: JSON.stringify({ query: q, variables: { o: chu, n: ten, h: `${NHANH_KHO}:kho-hinh`, v: `${NHANH_KHO}:nhan-vat` } }),
  });
  const j = (await r.json().catch(() => null)) as { data?: { repository: { h: { entries: Muc[] } | null; v: { entries: Muc[] } | null } | null }; errors?: { message: string }[] } | null;
  if (!r.ok || !j) throw new LoiKho(`GitHub lỗi HTTP ${r.status} khi đọc kho.`);
  if (j.errors?.length) throw new LoiKho(`GitHub: ${j.errors.map((e) => e.message).join('; ')}`);
  if (!j.data?.repository) throw new LoiKho('Chìa khóa GitHub không xem được repo máy dựng — cấp thêm quyền cho chìa.');
  const eh = j.data.repository.h?.entries ?? [];
  const ev = j.data.repository.v?.entries ?? [];

  const json = new Map(eh.filter((e) => e.name.endsWith('.json')).map((e) => [e.name.slice(0, -5), e]));
  const hinh: HinhKho[] = eh.filter((e) => e.name.endsWith('.png')).map((e) => {
    const t = e.name.slice(0, -4);
    const mj = json.get(t);
    let m: Partial<HinhKho> = {};
    try { m = JSON.parse(mj?.object?.text ?? '{}'); } catch { /* json hỏng: hiện tên thôi */ }
    return {
      ten: t, mo_ta: m.mo_ta ?? '', dung_khi: m.dung_khi ?? '', nhan: Array.isArray(m.nhan) ? m.nhan : [], san_pham: m.san_pham ?? '',
      neo: (m.neo ?? {}) as HinhKho['neo'], nguon: m.nguon ?? '', ngay: m.ngay ?? '', sha_json: mj?.oid ?? null, sha_png: e.oid,
    };
  });

  let tt: Record<string, { mo_ta?: string; dung_khi?: string }> = {};
  try { tt = JSON.parse(ev.find((e) => e.name === 'tu-the.json')?.object?.text ?? '{}'); } catch { /* bỏ qua */ }
  const png = ev.filter((e) => /^p_.+\.png$/.test(e.name));
  const tuThe: TuThe[] = Object.entries(tt).filter(([k]) => !k.startsWith('_')).map(([k, v]) => ({
    ten: k, mo_ta: v.mo_ta ?? '', dung_khi: v.dung_khi ?? '', goc: TU_THE_GOC.includes(k),
    // p_<tư thế>.png + biến thể biểu cảm p_<tư thế>_<m1|m2|nham|ngon|nhay>.png (tên tư thế không có dấu gạch dưới)
    files: png.filter((e) => e.name === `p_${k}.png` || e.name.startsWith(`p_${k}_`))
      .map((e) => ({ ten: e.name, sha: e.oid })),
  }));
  return { hinh, tuThe, hoSo: ev.some((e) => e.name === 'nv_ho_so.png') };
}

/** Nội dung 1 file trong kho (ảnh nhỏ cho trang Kho). */
export async function docFile(duong: string): Promise<Response> {
  // clip xem trước hiệu ứng nằm cùng code máy dựng (nhánh main), còn lại ở nhánh kho
  const hu = /^Hieu ung\/[\w-]+\/xem\.mp4$/.test(duong);
  if (!hu && !/^(_nho\/(kho-hinh|nhan-vat)\/[^/]+\.jpg|(kho-hinh|nhan-vat)\/[^/]+\.png|avatar\/anh\/[\w-]+\.jpg)$/.test(duong)) throw new LoiKho('Đường dẫn không hợp lệ');
  return gh(`/repos/${REPO()}/contents/${duong.split('/').map(encodeURIComponent).join('/')}?ref=${hu ? 'main' : NHANH_KHO}`, {
    headers: { Accept: 'application/vnd.github.raw' },
  });
}

async function ghiFile(duong: string, noiDung: string, sha: string | null, loiNhan: string): Promise<void> {
  const r = await gh(`/repos/${REPO()}/contents/${duong.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'PUT',
    body: JSON.stringify({ message: loiNhan, content: Buffer.from(noiDung, 'utf8').toString('base64'), branch: NHANH_KHO, ...(sha ? { sha } : {}) }),
  });
  if (r.status === 409 || r.status === 422) throw new LoiKho('Kho vừa đổi (máy dựng mới đẩy lên) — tải lại trang rồi sửa lại.');
  if (!r.ok) throw new LoiKho(`GitHub không ghi được ${duong} (HTTP ${r.status}).`);
}

async function xoaFile(duong: string, sha: string, loiNhan: string): Promise<void> {
  const r = await gh(`/repos/${REPO()}/contents/${duong.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'DELETE',
    body: JSON.stringify({ message: loiNhan, sha, branch: NHANH_KHO }),
  });
  if (r.status === 404) return; // đã không còn
  if (r.status === 409 || r.status === 422) throw new LoiKho('Kho vừa đổi (máy dựng mới đẩy lên) — tải lại trang rồi làm lại.');
  if (!r.ok) throw new LoiKho(`GitHub không xóa được ${duong} (HTTP ${r.status}).`);
}

async function docJson(duong: string): Promise<{ data: Record<string, unknown>; sha: string | null }> {
  const r = await gh(`/repos/${REPO()}/contents/${duong.split('/').map(encodeURIComponent).join('/')}?ref=${NHANH_KHO}`);
  if (r.status === 404) return { data: {}, sha: null };
  if (!r.ok) throw new LoiKho(`GitHub không đọc được ${duong} (HTTP ${r.status}).`);
  const j = (await r.json()) as { content: string; sha: string };
  return { data: JSON.parse(Buffer.from(j.content, 'base64').toString('utf8')), sha: j.sha };
}

const TEN_HOP_LE = /^[\w.-]+$/;

/** Sửa mô tả / nhãn / sản phẩm của 1 hình (giữ nguyên các thông tin khác như điểm neo, kích thước). */
export async function suaHinh(ten: string, sua: { mo_ta: string; dung_khi: string; nhan: string[]; san_pham: string }, ai: string): Promise<void> {
  if (!TEN_HOP_LE.test(ten)) throw new LoiKho('Tên hình không hợp lệ');
  const { data, sha } = await docJson(`kho-hinh/${ten}.json`);
  const moi = { ...data, ten, mo_ta: sua.mo_ta, dung_khi: sua.dung_khi, nhan: sua.nhan, san_pham: sua.san_pham };
  await ghiFile(`kho-hinh/${ten}.json`, `${JSON.stringify(moi, null, 1)}\n`, sha, `App: ${ai} sửa thông tin hình ${ten}`);
}

/** Xóa 1 hình khỏi kho (video đã dựng không ảnh hưởng: hình đã chép vào dự án). */
export async function xoaHinh(ten: string, shaPng: string, shaJson: string | null, ai: string): Promise<void> {
  if (!TEN_HOP_LE.test(ten)) throw new LoiKho('Tên hình không hợp lệ');
  await xoaFile(`kho-hinh/${ten}.png`, shaPng, `App: ${ai} xóa hình ${ten}`);
  if (shaJson) await xoaFile(`kho-hinh/${ten}.json`, shaJson, `App: ${ai} xóa hình ${ten}`);
}

/** Xóa 1 tư thế phụ (không xóa 4 tư thế gốc): các file p_<tư thế>*.png + dòng trong tu-the.json. */
export async function xoaTuThe(ten: string, ai: string): Promise<void> {
  if (!TEN_HOP_LE.test(ten)) throw new LoiKho('Tên tư thế không hợp lệ');
  if (TU_THE_GOC.includes(ten)) throw new LoiKho('Không xóa được tư thế gốc của nhân vật.');
  const { tuThe } = await docKho();
  const t = tuThe.find((x) => x.ten === ten);
  if (!t) return;
  const { data, sha } = await docJson('nhan-vat/tu-the.json');
  delete data[ten];
  await ghiFile('nhan-vat/tu-the.json', `${JSON.stringify(data, null, 1)}\n`, sha, `App: ${ai} xóa tư thế ${ten}`);
  for (const f of t.files) await xoaFile(`nhan-vat/${f.ten}`, f.sha, `App: ${ai} xóa tư thế ${ten}`);
}

// ───────────── Look người nói (phong cách Avatar) ─────────────
//   avatar/look.json      máy dựng ghi (hỏi HeyGen + AI mô tả), app CHỈ ĐỌC
//   avatar/sua-tay.json   app ghi phần chủ shop sửa: {<look_id>: {ten?, mo_ta?, cam_giay?, an?}} — đè lên mô tả AI.
//   Tách 2 file để máy và app không ghi đè nhau khi cùng sửa.
export interface LookKho {
  id: string; ten: string; mo_ta: string; cam_giay: string; boi_canh: string; tu_the: string; hop: string[];
  anh: string; loai: string; an: boolean; tu_sua: boolean; sua: Partial<Record<'ten' | 'mo_ta' | 'cam_giay' | 'an', unknown>>;
}

export async function docLook(): Promise<{ look: LookKho[]; capNhat: string }> {
  const [goc, sua] = await Promise.all([docJson('avatar/look.json'), docJson('avatar/sua-tay.json')]);
  const ds = (goc.data.look ?? {}) as Record<string, Record<string, unknown>>;
  const st = sua.data as Record<string, Record<string, unknown>>;
  const look: LookKho[] = Object.entries(ds).map(([id, x]) => {
    const s2 = st[id] ?? {};
    const lay = (k: string) => String((k in s2 ? s2[k] : x[k]) ?? '');
    return {
      id, ten: lay('ten'), mo_ta: lay('mo_ta'), cam_giay: lay('cam_giay'), boi_canh: String(x.boi_canh ?? ''), tu_the: String(x.tu_the ?? ''),
      hop: Array.isArray(x.hop) ? (x.hop as string[]) : [], anh: String(x.anh ?? ''), loai: String(x.loai ?? ''),
      an: Boolean('an' in s2 ? s2.an : x.an), tu_sua: Boolean(x.tu_sua) || ['ten', 'mo_ta', 'cam_giay'].some((k) => k in s2), sua: s2,
    };
  });
  return { look, capNhat: String(goc.data.cap_nhat ?? '') };
}

/** Sửa 1 look (null = bỏ phần sửa tay của trường đó, quay về mô tả AI). */
export async function suaLook(id: string, sua: Partial<Record<'ten' | 'mo_ta' | 'cam_giay', string | null>> & { an?: boolean | null }, ai: string): Promise<void> {
  if (!/^[\w-]+$/.test(id)) throw new LoiKho('Mã look không hợp lệ');
  const { data, sha } = await docJson('avatar/sua-tay.json');
  const cu = { ...((data[id] ?? {}) as Record<string, unknown>) };
  for (const [k, v] of Object.entries(sua)) {
    if (v === null || v === undefined) delete cu[k];
    else cu[k] = v;
  }
  if (Object.keys(cu).length) data[id] = cu;
  else delete data[id];
  await ghiFile('avatar/sua-tay.json', `${JSON.stringify(data, null, 1)}
`, sha, `App: ${ai} sửa look ${id.slice(0, 8)}`);
}

// ───────────── Kho hiệu ứng (A4) ─────────────
//   Hieu ung/<mã>/hieu-ung.json + xem.mp4 nằm ở nhánh main (cùng code máy dựng vẽ hiệu ứng) — app CHỈ XEM.
export interface HieuUng {
  ma: string; ten: string; nguon: string; dung_khi: string; tham_so: Record<string, string>; vi_du: unknown; co_xem: boolean; sha_xem: string;
  /** '' = dùng chung (máy dựng chung: Cơ bản, Avatar…); 'Do Hoa' = chỉ phong cách Đồ họa */
  phong_cach: string;
}

type MucCay = { name: string; object: { entries?: Muc[] } | null };

export async function docHieuUng(): Promise<HieuUng[]> {
  const [chu, ten] = REPO().split('/');
  const q = `query($o: String!, $n: String!, $e: String!) { repository(owner: $o, name: $n) {
    object(expression: $e) { ... on Tree { entries { name object { ... on Tree { entries { name oid object { ... on Blob { text } } } } } } } } } }`;
  const r = await gh('/graphql', { method: 'POST', body: JSON.stringify({ query: q, variables: { o: chu, n: ten, e: 'main:Hieu ung' } }) });
  const j = (await r.json().catch(() => null)) as { data?: { repository: { object: { entries: MucCay[] } | null } | null }; errors?: { message: string }[] } | null;
  if (!r.ok || !j) throw new LoiKho(`GitHub lỗi HTTP ${r.status} khi đọc kho hiệu ứng.`);
  if (j.errors?.length) throw new LoiKho(`GitHub: ${j.errors.map((e) => e.message).join('; ')}`);
  const ds = j.data?.repository?.object?.entries ?? [];
  return ds.filter((d) => d.object?.entries).map((d) => {
    const f = d.object!.entries!;
    let m: Partial<HieuUng> = {};
    try { m = JSON.parse(f.find((e) => e.name === 'hieu-ung.json')?.object?.text ?? '{}'); } catch { /* json hỏng: hiện tên thôi */ }
    const xem = f.find((e) => e.name === 'xem.mp4');
    return {
      ma: d.name, ten: m.ten ?? d.name, nguon: m.nguon ?? '', dung_khi: m.dung_khi ?? '',
      tham_so: (m.tham_so ?? {}) as Record<string, string>, vi_du: m.vi_du ?? null, co_xem: Boolean(xem), sha_xem: xem?.oid ?? '',
      phong_cach: typeof m.phong_cach === 'string' ? m.phong_cach : '',
    };
  });
}
