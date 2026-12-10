'use client';

import { useActionState, useState } from 'react';
import type { LookKho } from '@/lib/kho-do-hoa';
import { suaLookKho } from './actions';

function KetQua({ loi, pending }: { loi: string | null; pending: boolean }) {
  if (pending) return <span className="meta">Đang gửi…</span>;
  if (!loi) return null;
  return <span className={loi.startsWith('✓') ? 'on' : 'warn'}>{loi}</span>;
}

/** 1 look người nói: ảnh, mô tả (AI viết / chủ shop sửa), giày đang cầm, sửa, ẩn / hiện. */
export function TheLook({ l, sua }: { l: LookKho; sua: boolean }) {
  const [mo, setMo] = useState(false);
  const [loi, act, dang] = useActionState(suaLookKho, null);
  return (
    <figure className={`card ${l.an ? 'mo-di' : ''}`}>
      {l.anh
        ? <img src={`/video/kho-do-hoa/anh?p=${encodeURIComponent(`avatar/${l.anh}`)}`} alt={l.ten} loading="lazy" />
        : <div className="meta">(chưa có ảnh)</div>}
      <figcaption>
        <strong>{l.ten || l.id.slice(0, 8)}</strong>{l.an && <span className="chip">đã ẩn</span>}{l.tu_sua && <span className="chip">✎ sửa tay</span>}
        {l.mo_ta && <div className="meta">{l.mo_ta}</div>}
        <div className="meta">{l.cam_giay ? <>👟 <strong>Có giày: {l.cam_giay}</strong> — chỉ dùng cho video nói về đúng đôi này</> : 'Tay không, không có giày trong khung'}</div>
        {!!l.hop.length && <div className="inline wrap">{l.hop.map((h) => <span key={h} className="chip">{h}</span>)}</div>}
        <div className="meta">{l.loai === 'digital_twin' ? 'video twin' : 'photo avatar'} · <code>{l.id.slice(0, 8)}</code></div>
        {sua && (
          <>
            <div className="inline wrap">
              <button type="button" className="ghost" onClick={() => setMo(!mo)}>{mo ? 'Đóng' : '✎ Sửa'}</button>
              <form action={act}>
                <input type="hidden" name="id" value={l.id} />
                <button type="submit" name="hanh_dong" value={l.an ? 'hien' : 'an'} className="ghost" disabled={dang}>{l.an ? '👁 Hiện lại' : '🚫 Ẩn (không dùng)'}</button>
              </form>
            </div>
            {mo && (
              <form action={act} className="settings wide">
                <input type="hidden" name="id" value={l.id} />
                <label>Tên<input name="ten" defaultValue={l.ten} required /></label>
                <label>Mô tả (máy đọc để chọn look cho đúng đoạn)<textarea name="mo_ta" rows={3} defaultValue={l.mo_ta} required /></label>
                <label>
                  Giày trong khung
                  <span className="meta">Mọi đôi giày nhìn rõ (đang cầm, đặt trên thùng, dưới chân). Để trống = tay không.</span>
                  <input name="cam_giay" defaultValue={l.cam_giay} placeholder="vd Mizuno Monarcida hồng" />
                </label>
                <div className="actions">
                  <button type="submit" name="hanh_dong" value="luu" disabled={dang}>Lưu</button>
                  {l.tu_sua && <button type="submit" name="hanh_dong" value="bo_sua" className="ghost" disabled={dang}>↺ Về mô tả AI</button>}
                </div>
              </form>
            )}
          </>
        )}
        <KetQua loi={loi} pending={dang} />
      </figcaption>
    </figure>
  );
}
