'use client';

import { useActionState, useMemo, useState } from 'react';
import { uocTienAvatar, usd, type Cong1Avatar, type SuaAvatar } from '@/lib/video';
import { duyetKeHoachAvatar, veCong1Avatar } from '../actions';

/** Ảnh look nằm trong kho trên GitHub (máy dựng đẩy lên) — đi qua route có kiểm tra quyền. */
const anhLook = (p: string) => (p ? `/video/kho-do-hoa/anh?p=${encodeURIComponent(`avatar/${p}`)}` : '');

function KetQua({ loi, pending }: { loi: string | null; pending: boolean }) {
  if (pending) return <span className="meta">Đang gửi…</span>;
  return loi ? <span className="warn">{loi}</span> : null;
}

/** CỔNG 1 video Avatar: từng đoạn (người nói / cảnh trám) — đổi look bằng cách bấm ảnh, đổi loại đoạn, sửa lời.
 *  Ước tính tiền HeyGen tính lại ngay khi sửa (đoạn đã có clip + không đổi thì không tốn). */
export function CongAvatar({ job, c, admin, lam }: { job: string; c: Cong1Avatar; admin: boolean; lam: boolean }) {
  const [loi, action, pending] = useActionState(duyetKeHoachAvatar, null);
  const [sua, setSua] = useState<SuaAvatar>({});
  const [moLook, setMoLook] = useState<string | null>(null);
  const [engine, setEngine] = useState(c.engine ?? '');
  const uoc = useMemo(() => uocTienAvatar(c, sua, engine || undefined), [c, sua, engine]);
  const tran = c.tran_usd ?? 5;
  const quaTran = uoc.usd > tran;
  const eChon = c.engines?.find((e) => e.ma === engine);
  const doiEngine = !!c.engine && engine !== c.engine;
  // chỉ cho chọn look làm được engine đang chọn (look bản cũ chưa có danh sách engine thì coi như được)
  const looks = Object.entries(c.look).filter(([, l]) => !engine || !l.engine?.length || l.engine.includes(engine));
  const dat = (id: string, x: SuaAvatar[string]) => setSua((s) => {
    const m = { ...s[id], ...x };
    const moi: SuaAvatar = { ...s, [id]: m };
    const goc = c.doan.find((d) => d.id === id)!;
    // bỏ các trường trùng bản gốc → nút "bỏ sửa" đúng nghĩa, ước tính không tính nhầm
    if (m.look === goc.look) delete m.look;
    if (m.loai === goc.loai) delete m.loai;
    if (m.loi != null && m.loi.trim() === goc.loi.trim()) delete m.loi;
    if (!Object.keys(m).length) delete moi[id];
    return moi;
  });
  const soSua = Object.keys(sua).length;

  return (
    <form action={action} className="settings wide">
      <input type="hidden" name="job" value={job} />
      <input type="hidden" name="sua" value={JSON.stringify(sua)} />
      <input type="hidden" name="engine" value={engine} />
      {(c.engines?.length ?? 0) > 1 && (
        <label className="inline wrap">
          <strong>Engine HeyGen</strong>
          <select value={engine} onChange={(e) => setEngine(e.target.value)} disabled={!lam} style={{ width: 'auto', marginTop: 0 }}>
            {c.engines!.map((e) => (
              <option key={e.ma} value={e.ma}>
                {e.ten} — {usd(e.usd_moi_giay)}/giây{e.da_do ? '' : ' (chưa đo giá)'}{e.mac_dinh ? ' · mặc định' : ''}
              </option>
            ))}
          </select>
          {doiEngine && <span className="warn">Đổi engine: làm lại TẤT CẢ đoạn người nói (clip cũ không dùng lại được).</span>}
          {eChon && !eChon.da_do && <span className="meta">Engine mới chưa đo giá — tạm ước theo engine đắt nhất; máy tự đo giá thật ở lần dùng đầu.</span>}
        </label>
      )}
      <p className="meta">
        {c.doan.length} đoạn · dài ~{Math.round(uoc.giayTong)}s · người nói ~{Math.round(uoc.giayNguoiNoi)}s
        ({Math.round((uoc.giayNguoiNoi / Math.max(uoc.giayTong, 1)) * 100)}%) · bấm ảnh look để đổi, sửa lời ngay trong ô.
        {c.ghi_chu && <> · Máy ghi chú: {c.ghi_chu}</>}
      </p>
      <div className="doan-avatar">
        {c.doan.map((d, i) => {
          const x = sua[d.id] ?? {};
          const loai = x.loai ?? d.loai;
          const look = x.look ?? d.look ?? '';
          const lk = c.look[look];
          const daDoi = !!sua[d.id];
          return (
            <div key={d.id} className={`card doan-avatar-dong ${loai === 'nguoi-noi' ? 'la-nguoi-noi' : 'la-tram'} ${daDoi ? 'da-doi' : ''}`}>
              <div className="doan-avatar-trai">
                {loai === 'nguoi-noi' ? (
                  <button type="button" className="look-nho" onClick={() => setMoLook(moLook === d.id ? null : d.id)} title="Bấm để đổi look">
                    {lk?.anh ? <img src={anhLook(lk.anh)} alt={lk.ten} /> : <span className="meta">chọn look</span>}
                  </button>
                ) : <div className="look-nho tram">🎞 cảnh trám</div>}
              </div>
              <div className="doan-avatar-giua">
                <div className="inline wrap">
                  <strong>{i + 1}.</strong>
                  <select value={loai} onChange={(e) => dat(d.id, { loai: e.target.value as 'nguoi-noi' | 'tram' })} disabled={!lam} style={{ width: 'auto', marginTop: 0 }}>
                    <option value="nguoi-noi">🧑 Người nói</option>
                    <option value="tram">🎞 Cảnh trám</option>
                  </select>
                  <span className="meta">~{d.giay}s</span>
                  {loai === 'nguoi-noi' && lk && <span className="meta">· {lk.ten}</span>}
                  {loai === 'nguoi-noi' && d.da_co && !daDoi && !doiEngine && <span className="chip">✓ đã có clip, không tốn tiền</span>}
                  {daDoi && <button type="button" className="ghost" onClick={() => setSua((s) => { const m = { ...s }; delete m[d.id]; return m; })}>↺ bỏ sửa</button>}
                </div>
                <textarea rows={2} value={x.loi ?? d.loi} disabled={!lam} onChange={(e) => dat(d.id, { loi: e.target.value })} />
                {d.tieu_de && <div className="meta">🔠 Tiêu đề lớn: {d.tieu_de.replace(/\|/g, ' / ')}</div>}
                {loai === 'tram' && d.tram_du_kien && <div className="meta">🎞 Dự kiến: {d.tram_du_kien}</div>}
                {moLook === d.id && loai === 'nguoi-noi' && (
                  <div className="luoi-look">
                    {looks.map(([id, l]) => (
                      <button type="button" key={id} className={`look-chon ${id === look ? 'active' : ''}`}
                        onClick={() => { dat(d.id, { look: id }); setMoLook(null); }} title={`${l.mo_ta}${l.cam_giay ? ` — cầm: ${l.cam_giay}` : ''}`}>
                        {l.anh ? <img src={anhLook(l.anh)} alt={l.ten} /> : null}
                        <span>{l.ten}{l.cam_giay ? ' 👟' : ''}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className={`verify ${quaTran ? 'warn' : ''}`}>
        <strong>Ước tính tiền HeyGen nếu duyệt: {usd(uoc.usd)}</strong>
        <span className="meta"> — làm mới {Math.round(uoc.giayLam)}s người nói × {usd(uoc.usdMoiGiay)}/giây{eChon ? ` (${eChon.ten})` : ''}{soSua ? ` · đang sửa ${soSua} đoạn` : ''}. Chưa gồm AI (~$1,5).</span>
        {quaTran && (
          <label className="inline">
            <input type="checkbox" name="dong_y_tien" style={{ width: 'auto' }} />
            <span className="warn">Quá mức trần {usd(tran)} — tao đồng ý chi khoản này</span>
          </label>
        )}
      </div>
      <label>
        <strong>Ghi chú / góp ý</strong>
        <span className="meta">Duyệt kèm ghi chú: máy làm tiếp và lưu ý khi dựng. Muốn AI chia lại đoạn / đổi nhiều thứ: ghi góp ý rồi bấm "Lập lại kế hoạch" (chưa tốn tiền HeyGen).</span>
        <textarea name="ghi_chu" rows={3} disabled={!lam} />
      </label>
      {lam && (
        <div className="actions">
          {admin
            ? <button type="submit" name="hanh_dong" value="duyet" disabled={pending}>✓ Duyệt — làm giọng + người nói ({usd(uoc.usd)})</button>
            : <span className="meta">Chỉ admin duyệt được bước này (bắt đầu tốn tiền HeyGen).</span>}
          <button type="submit" name="hanh_dong" value="lam-lai" className="ghost" disabled={pending}>↻ Lập lại kế hoạch theo góp ý</button>
          <KetQua loi={loi} pending={pending} />
        </div>
      )}
    </form>
  );
}

/** Bản nháp video Avatar: quay về cổng 1 để sửa lời / đổi look. */
export function VeCong1({ job }: { job: string }) {
  const [loi, action, pending] = useActionState(veCong1Avatar, null);
  return (
    <form action={action} className="inline wrap">
      <input type="hidden" name="job" value={job} />
      <button type="submit" className="ghost" disabled={pending}>✎ Sửa lời / đổi look (về cổng 1)</button>
      <span className="meta">Sai lời đọc, look chưa hợp: sửa ở cổng 1 rồi duyệt lại — chỉ đoạn đổi mới tốn tiền HeyGen.</span>
      <KetQua loi={loi} pending={pending} />
    </form>
  );
}
