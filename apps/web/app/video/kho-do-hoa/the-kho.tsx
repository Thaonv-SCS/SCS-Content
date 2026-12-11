'use client';

import { useActionState, useState } from 'react';
import { suaHinhKho, xoaHinhKho, xoaTuTheKho } from './actions';

export const anhKho = (p: string, v: string) => `/video/kho-do-hoa/anh?p=${encodeURIComponent(p)}&v=${v.slice(0, 8)}`;

function KetQua({ loi, pending }: { loi: string | null; pending: boolean }) {
  if (pending) return <span className="meta">Đang gửi…</span>;
  if (!loi) return null;
  return <span className={loi.startsWith('✓') ? 'on' : 'warn'}>{loi}</span>;
}

export interface HinhThe {
  ten: string; mo_ta: string; dung_khi: string; nhan: string[]; san_pham: string; neo: Record<string, [number, number]>;
  nguon: string; ngay: string; sha_json: string | null; sha_png: string;
}

/** 1 hình trong kho: ảnh (chấm neo), thông tin, sửa nhãn / mô tả, xóa. */
export function TheHinh({ h, sua }: { h: HinhThe; sua: boolean }) {
  const [mo, setMo] = useState(false);
  const [loiSua, actSua, dangSua] = useActionState(suaHinhKho, null);
  const [loiXoa, actXoa, dangXoa] = useActionState(xoaHinhKho, null);
  return (
    <figure className="card">
      <div className="neo-khung">
        <a href={anhKho(`kho-hinh/${h.ten}.png`, h.sha_png)} target="_blank" rel="noreferrer">
          <img src={anhKho(`_nho/kho-hinh/${h.ten}.jpg`, h.sha_png)} alt={h.mo_ta || h.ten} loading="lazy" />
        </a>
        {Object.entries(h.neo).map(([k, [x, y]]) => (
          <span key={k} className="neo-cham tinh" style={{ left: `${x * 100}%`, top: `${y * 100}%` }} title={k} />
        ))}
      </div>
      <figcaption>
        <strong>{h.ten}</strong>
        {h.mo_ta && <div className="meta">{h.mo_ta}</div>}
        {h.dung_khi && <div className="meta">🎯 Dùng khi: {h.dung_khi}</div>}
        <div className="inline wrap">
          {h.nhan.map((n) => <span key={n} className="chip">{n}</span>)}
          {h.san_pham && <span className="chip">🛒 {h.san_pham}</span>}
        </div>
        {!!Object.keys(h.neo).length && <div className="meta">Điểm neo: {Object.keys(h.neo).join(', ')}</div>}
        <div className="meta">{[h.nguon, h.ngay].filter(Boolean).join(' · ')}</div>
      </figcaption>
      {sua && !mo && <button type="button" className="ghost" onClick={() => setMo(true)}>✎ Sửa / xóa</button>}
      {sua && mo && (
        <>
          <form action={actSua} className="settings">
            <input type="hidden" name="ten" value={h.ten} />
            <label>Mô tả<textarea name="mo_ta" rows={2} defaultValue={h.mo_ta} /></label>
            <label>Dùng khi (AI đọc để chọn hình cho video sau)<textarea name="dung_khi" rows={2} defaultValue={h.dung_khi}
              placeholder="vd: nói về giày nhẹ, tốc độ; so sánh giày nhẹ với giày nặng" /></label>
            <label>Nhãn (cách nhau bằng dấu phẩy)<input name="nhan" defaultValue={h.nhan.join(', ')} /></label>
            <label>Sản phẩm<input name="san_pham" defaultValue={h.san_pham} /></label>
            <div className="inline wrap">
              <button type="submit" disabled={dangSua}>Lưu</button>
              <button type="button" className="ghost" onClick={() => setMo(false)}>Đóng</button>
              <KetQua loi={loiSua} pending={dangSua} />
            </div>
          </form>
          <form action={actXoa} className="inline wrap"
            onSubmit={(e) => { if (!confirm(`Xóa hình "${h.ten}" khỏi kho? Video đã dựng không ảnh hưởng; video sau sẽ không dùng hình này nữa.`)) e.preventDefault(); }}>
            <input type="hidden" name="ten" value={h.ten} />
            <input type="hidden" name="sha_png" value={h.sha_png} />
            <input type="hidden" name="sha_json" value={h.sha_json ?? ''} />
            <button type="submit" className="ghost danger" disabled={dangXoa}>✕ Xóa khỏi kho</button>
            <KetQua loi={loiXoa} pending={dangXoa} />
          </form>
        </>
      )}
    </figure>
  );
}

/** 1 tư thế nhân vật: ảnh gốc + các biến thể biểu cảm; tư thế phụ (máy vẽ thêm) xóa được. */
export function TheTuThe({ t, sua }: {
  t: { ten: string; mo_ta: string; dung_khi: string; goc: boolean; files: { ten: string; sha: string }[] }; sua: boolean;
}) {
  const [loi, act, dang] = useActionState(xoaTuTheKho, null);
  return (
    <figure className="card">
      <div className="nv-bien-the">
        {t.files.map((f) => (
          <a key={f.ten} href={anhKho(`nhan-vat/${f.ten}`, f.sha)} target="_blank" rel="noreferrer" title={f.ten}>
            <img src={anhKho(`_nho/nhan-vat/${f.ten.replace(/\.png$/, '.jpg')}`, f.sha)} alt={f.ten} loading="lazy" />
          </a>
        ))}
      </div>
      <figcaption>
        <strong>{t.ten}</strong> <span className="meta">{t.goc ? 'tư thế gốc' : 'tư thế thêm'} · {t.files.length} ảnh</span>
        {t.mo_ta && <div className="meta">{t.mo_ta}</div>}
        {t.dung_khi && <div className="meta">Dùng khi: {t.dung_khi}</div>}
      </figcaption>
      {sua && !t.goc && (
        <form action={act} className="inline wrap"
          onSubmit={(e) => { if (!confirm(`Xóa tư thế "${t.ten}" (${t.files.length} ảnh)?`)) e.preventDefault(); }}>
          <input type="hidden" name="ten" value={t.ten} />
          <button type="submit" className="ghost danger" disabled={dang}>✕ Xóa tư thế</button>
          <KetQua loi={loi} pending={dang} />
        </form>
      )}
    </figure>
  );
}
