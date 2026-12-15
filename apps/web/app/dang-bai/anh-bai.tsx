'use client';

import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';

/** 1 ảnh của bài: p = đường dẫn trong kho "dang-bai-anh"; url = link xem (link ký tạm hoặc ảnh trên máy vừa chọn). */
export interface AnhHien { p: string; w?: number; h?: number; ten?: string; url: string }

const TOI_DA = 10; // Instagram carousel tối đa 10 ảnh
const RONG_TOI_DA = 1080; // Facebook / Instagram hiển thị 1080 px
const KHO = 'dang-bai-anh';

/** Thu nhỏ ảnh ngay trên máy (giữ đúng chiều xoay ảnh điện thoại) → JPEG rộng tối đa 1080 px. */
async function thuNho(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  const bm = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const tl = Math.min(1, RONG_TOI_DA / bm.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bm.width * tl);
  c.height = Math.round(bm.height * tl);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff'; // PNG nền trong suốt → nền trắng
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bm, 0, 0, c.width, c.height);
  bm.close();
  const blob = await new Promise<Blob>((ok, hong) => c.toBlob((b) => (b ? ok(b) : hong(new Error('Không nén được ảnh'))), 'image/jpeg', 0.9));
  return { blob, w: c.width, h: c.height };
}

/** Instagram chỉ nhận tỉ lệ từ 4:5 (dọc) tới 1.91:1 (ngang). */
function canhBaoTiLe(a: AnhHien): string | null {
  if (!a.w || !a.h) return null;
  const r = a.w / a.h;
  if (r < 0.8 - 0.01) return 'Dọc hơn 4:5 — Instagram sẽ cắt bớt';
  if (r > 1.91 + 0.01) return 'Ngang hơn 1.91:1 — Instagram sẽ cắt bớt';
  return null;
}
const tenTiLe = (a: AnhHien) => {
  if (!a.w || !a.h) return '';
  const r = a.w / a.h;
  return Math.abs(r - 1) < 0.02 ? '1:1' : Math.abs(r - 0.8) < 0.02 ? '4:5' : `${a.w}×${a.h}`;
};

/** Ô ảnh của bài ảnh: chọn ảnh (máy tính / điện thoại) → thu nhỏ → tải thẳng lên kho; đổi thứ tự, bỏ ảnh. */
export function OAnhBai({ macDinh, duPhong = [], khoa }: { macDinh: AnhHien[]; duPhong?: AnhHien[]; khoa: boolean }) {
  const [ds, setDs] = useState<AnhHien[]>(macDinh);
  const [goc, setGoc] = useState(macDinh);
  if (macDinh !== goc) { setGoc(macDinh); setDs(macDinh); } // lưu xong trang tải lại
  // ảnh dự phòng (máy dựng đã chỉnh sẵn) chưa nằm trong bài
  const du = duPhong.filter((a) => !ds.some((x) => x.p === a.p));
  const [dang, setDang] = useState<string | null>(null);
  const [loi, setLoi] = useState<string | null>(null);

  async function chon(files: FileList | null) {
    if (!files?.length) return;
    setLoi(null);
    const con = TOI_DA - ds.length;
    const chonDuoc = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, Math.max(con, 0));
    if (files.length > chonDuoc.length) setLoi(`Tối đa ${TOI_DA} ảnh một bài — đã bỏ bớt ${files.length - chonDuoc.length} ảnh.`);
    const sb = supabaseBrowser();
    const thang = new Date().toISOString().slice(0, 7);
    for (const [i, f] of chonDuoc.entries()) {
      setDang(`Đang tải ảnh ${i + 1}/${chonDuoc.length}…`);
      try {
        const { blob, w, h } = await thuNho(f);
        const p = `${thang}/${crypto.randomUUID()}.jpg`;
        const { error } = await sb.storage.from(KHO).upload(p, blob, { contentType: 'image/jpeg' });
        if (error) throw new Error(error.message);
        const moi = { p, w, h, ten: f.name, url: URL.createObjectURL(blob) };
        setDs((x) => [...x, moi]);
      } catch (e) {
        setLoi(`Không tải được ${f.name}: ${(e as Error).message}`);
      }
    }
    setDang(null);
  }

  const doiCho = (i: number, j: number) => setDs((x) => {
    if (j < 0 || j >= x.length) return x;
    const y = [...x];
    [y[i], y[j]] = [y[j]!, y[i]!];
    return y;
  });

  return (
    <div>
      <strong>Ảnh ({ds.length}/{TOI_DA})</strong>
      <span className="meta"> Đăng đúng thứ tự dưới đây (ảnh đầu là ảnh bìa). Ảnh được thu nhỏ còn rộng 1080 px trước khi tải lên. Nên dùng khung 1:1 hoặc 4:5.</span>
      <input type="hidden" name="anh" value={JSON.stringify(ds.map(({ p, w, h, ten }) => ({ p, w, h, ten })))} />
      <div className="anh-bai">
        {ds.map((a, i) => {
          const cb = canhBaoTiLe(a);
          return (
            <figure key={a.p} className="anh-bai-o">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.url} alt={a.ten ?? `Ảnh ${i + 1}`} />
              <figcaption className="meta">
                {i + 1}. {tenTiLe(a)}{cb && <span className="warn"> · {cb}</span>}
              </figcaption>
              {!khoa && (
                <span className="inline">
                  <button type="button" className="ghost" onClick={() => doiCho(i, i - 1)} disabled={i === 0} title="Đưa lên trước">←</button>
                  <button type="button" className="ghost" onClick={() => doiCho(i, i + 1)} disabled={i === ds.length - 1} title="Đưa ra sau">→</button>
                  <button type="button" className="ghost" onClick={() => setDs((x) => x.filter((_, k) => k !== i))} title="Bỏ ảnh này">✕</button>
                </span>
              )}
            </figure>
          );
        })}
      </div>
      {!khoa && ds.length < TOI_DA && (
        <label className="inline">
          <input type="file" accept="image/*" multiple disabled={!!dang} onChange={(e) => { void chon(e.target.files); e.target.value = ''; }} />
        </label>
      )}
      {!khoa && !!du.length && (
        <details open className="anh-du">
          <summary className="meta">Ảnh dự phòng ({du.length}) — máy đã chỉnh sẵn, bấm + để thêm vào bài</summary>
          <div className="anh-bai">
            {du.map((a) => (
              <figure key={a.p} className="anh-bai-o">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.url} alt={a.ten ?? 'Ảnh dự phòng'} />
                <figcaption className="meta">{a.ten} · {tenTiLe(a)}</figcaption>
                <button type="button" className="ghost" disabled={ds.length >= TOI_DA} onClick={() => setDs((x) => [...x, a])}>+ Thêm vào bài</button>
              </figure>
            ))}
          </div>
        </details>
      )}
      {dang && <span className="meta">{dang}</span>}
      {loi && <span className="warn">{loi}</span>}
      {!khoa && !!ds.length && <span className="meta">Đổi thứ tự / bỏ ảnh xong nhớ bấm Lưu.</span>}
    </div>
  );
}
