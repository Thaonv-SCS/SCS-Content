'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { taoNhieuVideo, type KetQuaLink } from './actions';

/** Thêm nhiều video một lần: mỗi ô 1 link (dán nhiều dòng vào 1 ô cũng được) → mỗi video 1 bài nháp "đang soạn". */
export function NhieuVideo() {
  const [links, setLinks] = useState<string[]>(['', '']);
  const [ketQua, setKetQua] = useState<KetQuaLink[] | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTao, startTao] = useTransition();

  const doi = (i: number, v: string) => {
    // dán nhiều dòng vào 1 ô → tách ra nhiều ô
    const dong = v.split(/\s+/).filter(Boolean);
    if (dong.length > 1) {
      setLinks((ds) => [...ds.slice(0, i), ...dong, ...ds.slice(i + 1).filter(Boolean)]);
    } else {
      setLinks((ds) => ds.map((x, j) => (j === i ? v : x)));
    }
  };

  const tao = () => startTao(async () => {
    setLoi(null);
    setKetQua(null);
    const r = await taoNhieuVideo(links);
    if (r.loi) { setLoi(r.loi); return; }
    setKetQua(r.ketQua);
    // link đã tạo bài xong thì xóa khỏi ô, chỉ để lại link lỗi để sửa
    const conLoi = new Set(r.ketQua.filter((k) => !k.id).map((k) => k.link));
    const ds = links.filter((l) => conLoi.has(l.trim()));
    setLinks(ds.length ? ds : ['', '']);
  });

  const soTao = ketQua?.filter((k) => k.id).length ?? 0;
  const coLink = links.some((l) => l.trim());

  return (
    <section className="card" style={{ marginBottom: 24 }}>
      <h2 style={{ marginTop: 0 }}>Thêm nhiều video một lần</h2>
      <p className="meta">
        Mỗi ô 1 link Drive (link file video hoặc link thư mục). Thư mục có nhiều video → mỗi video thành 1 bài.
        App tạo bài nháp &quot;đang soạn&quot; (tên tạm = tên file, caption trống) — sau đó vào từng bài điền caption + lên lịch.
      </p>
      {links.map((l, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
          <label style={{ flex: 1 }}>
            <span className="meta">Link {i + 1}</span>
            <input value={l} onChange={(e) => doi(i, e.target.value)} placeholder="https://drive.google.com/…" style={{ width: '100%' }} />
          </label>
          {links.length > 1 && (
            <button type="button" className="ghost" title="Bỏ ô này" onClick={() => setLinks((ds) => ds.filter((_, j) => j !== i))}>✕</button>
          )}
        </div>
      ))}
      <p style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="ghost" onClick={() => setLinks((ds) => [...ds, ''])}>+ Thêm link</button>
        <button type="button" disabled={dangTao || !coLink} onClick={tao}>{dangTao ? 'Đang kiểm tra link…' : 'Tạo bài nháp'}</button>
        {loi && <span className="warn">{loi}</span>}
      </p>
      {ketQua && (
        <div>
          <p className={soTao ? 'on' : 'warn'}>
            {soTao ? `✓ Đã tạo ${soTao} bài nháp.` : 'Chưa tạo được bài nào.'}{' '}
            {soTao > 0 && <Link href="/dang-bai">Về Đăng bài</Link>}
          </p>
          <ul>
            {ketQua.map((k, i) => (
              <li key={i}>
                {k.id
                  ? <><span className="on">✓</span> <Link href={`/dang-bai/${k.id}`}>{k.ten || 'Video dựng tay'}</Link></>
                  : <><span className="warn">✗ {k.ten ? `${k.ten}: ` : ''}{k.loi}</span> <span className="meta">{k.link}</span></>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
