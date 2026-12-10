'use client';

import { useActionState, useState } from 'react';
import { batDauForm, chot, chuyenMay, datTrangThai, duyetDanY, duyetHinh, duyetThe, gopY, huyViec, taoCover, xongCanhTram } from '../actions';

function KetQua({ loi, pending }: { loi: string | null; pending: boolean }) {
  if (pending) return <span className="meta">Đang gửi…</span>;
  return loi ? <span className="warn">{loi}</span> : null;
}

export function DuyetDanY({ job, coCauHoi, doHoa }: { job: string; coCauHoi: boolean; doHoa?: boolean }) {
  const [loi, action, pending] = useActionState(duyetDanY, null);
  return (
    <form action={action} className="settings wide">
      <input type="hidden" name="job" value={job} />
      <label>
        <strong>{doHoa ? 'Góp ý kế hoạch cảnh' : 'Ý kiến duyệt'}{coCauHoi ? ' (trả lời các câu hỏi ở trên)' : ''}</strong>
        <span className="meta">{doHoa
          ? 'vd: trang 3 dùng hình đế giày thay vì cả đôi; câu cuối ngắn lại; nhân vật chỉ tay ở câu "đá mới sướng"; khi đọc "hỗ trợ kiểm soát" thì khoanh tròn vùng vân ở mũi giày trên hình boot_kiem_soat. Góp ý hiệu ứng thì bấm "Sửa kế hoạch" để xem lại trước khi duyệt; góp ý nhỏ thì duyệt kèm góp ý, máy sửa rồi làm tiếp.'
          : 'vd: giữ đoạn 3b, bỏ 4b; cam kết bảo hành đúng; hook đổi thành "…"'}</span>
        <textarea name="ghi_chu" rows={4} />
      </label>
      {doHoa && (
        <p className="meta">
          🖌 <strong>Tự vẽ để đỡ tiền AI:</strong> hình mới (🆕) nào mày tự vẽ thì lưu file <strong>tên = tên hình</strong> (vd <code>boot_nhe.png</code>,
          bản sáng <code>boot_nhe_sang.png</code>), nền trắng / trong suốt, không có chữ — bỏ vào thư mục chuẩn bị sẵn hoặc tải lên ở trên
          <strong> trước khi bấm Duyệt</strong>. Máy dùng thẳng file đó; hình không có file thì máy tự vẽ.
        </p>
      )}
      <div className="actions">
        <button type="submit" name="hanh_dong" value="duyet" disabled={pending}>{doHoa ? '✓ Duyệt — làm giọng + vẽ hình' : '✓ Duyệt dàn ý'}</button>
        <button type="submit" name="hanh_dong" value="lam-lai" className="ghost" disabled={pending}>{doHoa ? '↻ Sửa kế hoạch theo góp ý' : '↻ Viết lại theo ý kiến'}</button>
        <KetQua loi={loi} pending={pending} />
      </div>
    </form>
  );
}

export function XongCanhTram({ job }: { job: string }) {
  const [loi, action, pending] = useActionState(xongCanhTram, null);
  return (
    <form action={action} className="settings wide">
      <input type="hidden" name="job" value={job} />
      <label>
        <strong>Ghi chú về cảnh trám (không bắt buộc)</strong>
        <span className="meta">Mỗi dòng 1 file: <code>tên file : dùng lúc nói gì ; lưu ý</code> — vd <code>da-bong-troi-mua.jpg : đoạn đá trời mưa ; ảnh ngang</code>. File đã có ghi-chu.txt trong thư mục Canh tram thì khỏi ghi lại.</span>
        <textarea name="ghi_chu" rows={3} />
      </label>
      <div className="actions">
        <button type="submit" disabled={pending}>✓ Xong cảnh trám — cho máy làm thẻ</button>
        <KetQua loi={loi} pending={pending} />
      </div>
    </form>
  );
}

export function DuyetThe({ job }: { job: string }) {
  const [loi, action, pending] = useActionState(duyetThe, null);
  return (
    <form action={action} className="settings wide">
      <input type="hidden" name="job" value={job} />
      <label>
        <strong>Sửa thẻ nào? (để trống = ok hết)</strong>
        <span className="meta">vd: bỏ số 3; số 2 đổi chữ thành "…"</span>
        <textarea name="ghi_chu" rows={2} />
      </label>
      <div className="actions">
        <button type="submit" disabled={pending}>✓ Duyệt thẻ — cho máy dựng</button>
        <KetQua loi={loi} pending={pending} />
      </div>
    </form>
  );
}

export function GopYChot({ job, doHoa = false }: { job: string; doHoa?: boolean }) {
  const [loiGopY, actGopY, dangGopY] = useActionState(gopY, null);
  const [loiChot, actChot, dangChot] = useActionState(chot, null);
  return (
    <div className="settings wide">
      <form action={actGopY} className="settings wide">
        <input type="hidden" name="job" value={job} />
        <label>
          <strong>Góp ý sửa</strong>
          <span className="meta">Ghi theo giây cho dễ: "giây 40 đổi tiếng khác", "bỏ sticker giây 72", "nhạc to hơn"</span>
          <textarea name="gop_y" rows={3} />
        </label>
        <label>
          <strong>Góp ý cover</strong>
          <span className="meta">
            {doHoa
              ? 'Để trống nếu cover ổn. Vd: "dùng hình giày đứng trên cỏ", "chữ đỏ thành: ĐINH NÀO BÁM CỎ?", "tiêu đề dòng 2 thành: Chọn đinh nào?", "nhân vật giơ ngón cái".'
              : 'Để trống nếu cover ổn. Vd: "chữ thành: KELME V-MACH | NHẸ 257 GRAM", "lấy khung cầm giày giơ cao", "chữ để phía trên".'}
            {' '}Chỉ góp ý cover thì máy không dựng lại video.
          </span>
          <textarea name="gop_y_cover" rows={2} />
        </label>
        <div className="actions">
          <button type="submit" className="ghost" disabled={dangGopY}>↻ Gửi góp ý cho máy sửa</button>
          <KetQua loi={loiGopY} pending={dangGopY} />
        </div>
      </form>
      <form action={actChot} className="settings wide card">
        <input type="hidden" name="job" value={job} />
        <strong>Chốt bản cuối</strong>
        <label>
          <span>Bản nháp dùng được không?</span>
          <select name="dung_duoc" defaultValue="co">
            <option value="co">Dùng được, chỉnh nhẹ</option>
            <option value="sua-nhieu">Phải sửa nhiều</option>
            <option value="khong">Không dùng được</option>
          </select>
        </label>
        <div className="actions">
          <button type="submit" disabled={dangChot}>✓ Chốt</button>
          <KetQua loi={loiChot} pending={dangChot} />
        </div>
      </form>
    </div>
  );
}

/** Tải file xong → giao việc cho máy. */
export function BatDau({ job }: { job: string }) {
  const [loi, action, pending] = useActionState(batDauForm, null);
  return (
    <form action={action} className="inline wrap">
      <input type="hidden" name="job" value={job} />
      <button type="submit" disabled={pending}>▶ Bắt đầu — giao cho máy dựng</button>
      <KetQua loi={loi} pending={pending} />
    </form>
  );
}

/** Cổng 2 video Đồ họa: lưới hình mới, mỗi hình 1 ô góp ý. */
type Neo = Record<string, [number, number]>;

/** Ảnh hình + chấm neo kéo được (chuột / ngón tay). Đổi chỗ chấm → ô ẩn neo_<tên> mang tọa độ mới (tỉ lệ 0..1) lên máy. */
function KeoNeo({ ten, url, neo, moTa }: { ten: string; url: string; neo: Neo; moTa?: Record<string, string> }) {
  const [diem, setDiem] = useState<Neo>(neo);
  const [dang, setDang] = useState<string | null>(null);
  const doi = Object.keys(diem).some((k) => diem[k]![0] !== neo[k]?.[0] || diem[k]![1] !== neo[k]?.[1]);
  const keo = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dang) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 1000) / 1000;
    const y = Math.round(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * 1000) / 1000;
    setDiem((d) => ({ ...d, [dang]: [x, y] }));
  };
  return (
    <>
      <div className="neo-khung keo" onPointerMove={keo} onPointerUp={() => setDang(null)} onPointerLeave={() => setDang(null)}>
        <img src={url} alt={ten} draggable={false} />
        {Object.entries(diem).map(([k, [x, y]]) => (
          <span key={k} className={`neo-cham ${dang === k ? 'dang-keo' : ''}`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            title={moTa?.[k] ? `${k}: ${moTa[k]}` : k}
            onPointerDown={(e) => { e.preventDefault(); (e.currentTarget.parentElement as HTMLElement).setPointerCapture?.(e.pointerId); setDang(k); }}>
            <em>{k}</em>
          </span>
        ))}
      </div>
      {doi && <input type="hidden" name={`neo_${ten}`} value={JSON.stringify(diem)} />}
      {doi && (
        <span className="meta on">
          Đã dời chấm neo — bấm Duyệt (hoặc Vẽ lại) để máy ghi.{' '}
          <button type="button" className="ghost" onClick={() => setDiem(neo)}>↺ Trả về chỗ cũ</button>
        </span>
      )}
    </>
  );
}

export function DuyetHinh({ job, hinh }: {
  job: string;
  hinh: {
    ten: string; loai: string; url: string | null; mo_ta?: string; van_de?: string; dat_soi?: boolean; lan_ve?: number;
    url_sach?: string | null; neo?: Neo; neo_mo_ta?: Record<string, string>;
  }[];
}) {
  const [loi, action, pending] = useActionState(duyetHinh, null);
  return (
    <form action={action} className="settings wide">
      <input type="hidden" name="job" value={job} />
      <div className="luoi-hinh">
        {hinh.map((h) => (
          <figure key={h.ten} className="card">
            {h.url_sach && h.neo && Object.keys(h.neo).length
              ? <KeoNeo ten={h.ten} url={h.url_sach} neo={h.neo} moTa={h.neo_mo_ta} />
              : h.url ? <a href={h.url} target="_blank" rel="noreferrer"><img src={h.url} alt={h.mo_ta || h.ten} /></a> : <p className="meta">Không có ảnh xem.</p>}
            <figcaption>
              <strong>{h.ten}</strong> <span className="meta">{h.loai === 'tu_the' ? 'tư thế nhân vật' : 'hình'}{h.lan_ve ? ` · vẽ ${h.lan_ve} lần` : ''}</span>
              {h.mo_ta && <div className="meta">{h.mo_ta}</div>}
              {h.dat_soi === false && <div className="warn">AI soi thấy chưa đạt: {h.van_de}</div>}
            </figcaption>
            <textarea name={`gy_${h.ten}`} rows={2} placeholder='Để trống = đạt. vd: "mũi giày quay sang phải" · "vẽ theo file boot_nhe.png" (AI vẽ lại theo ảnh) · "dùng file boot_nhe.png" (thay bằng file, không vẽ) · "điểm neo vung_kiem_soat: dời lên mũi giày" (chỉ đánh dấu lại)' />
          </figure>
        ))}
      </div>
      <div className="actions">
        <button type="submit" name="hanh_dong" value="duyet" disabled={pending}>✓ Duyệt hình — cho máy dựng</button>
        <button type="submit" name="hanh_dong" value="ve-lai" className="ghost" disabled={pending}>↻ Vẽ lại hình có góp ý</button>
        <KetQua loi={loi} pending={pending} />
      </div>
      <p className="meta">
        Hình đạt được cất vào kho hình, video sau dùng lại không tốn tiền vẽ. Chấm hồng trên hình = điểm neo (chỗ máy khoanh tròn / chỉ mũi tên).
        &quot;Dùng file …&quot; và &quot;điểm neo …&quot; không tốn tiền vẽ; file mới chép vào thư mục / tải lên vẫn dùng được.
      </p>
    </form>
  );
}

/** Nút "Tạo cover": máy làm cover mới rồi đóng vào video (không dựng lại video, ~2–3 phút). */
export function TaoCover({ job, daCo }: { job: string; daCo: boolean }) {
  const [loi, action, pending] = useActionState(taoCover, null);
  return (
    <form action={action} className="inline wrap"
      onSubmit={(e) => { if (daCo && !confirm('Làm cover mới thay cover hiện tại? (Muốn sửa theo ý thì ghi vào ô "Góp ý cover" bên dưới.)')) e.preventDefault(); }}>
      <input type="hidden" name="job" value={job} />
      <button type="submit" className={daCo ? 'ghost' : ''} disabled={pending}>{daCo ? '↻ Tạo lại cover' : '🖼 Tạo cover'}</button>
      <KetQua loi={loi} pending={pending} />
    </form>
  );
}

/** Hủy video: không làm nữa. Hỏi lại trước khi hủy. */
export function HuyViec({ job }: { job: string }) {
  const [loi, action, pending] = useActionState(huyViec, null);
  return (
    <form action={action} className="inline wrap"
      onSubmit={(e) => { if (!confirm('Hủy video này? Máy sẽ không làm tiếp nữa (admin mở lại được).')) e.preventDefault(); }}>
      <input type="hidden" name="job" value={job} />
      <input name="ly_do" placeholder="lý do hủy (không bắt buộc)" style={{ width: 240, marginTop: 0 }} />
      <button type="submit" className="ghost danger" disabled={pending}>✕ Hủy video</button>
      <KetQua loi={loi} pending={pending} />
    </form>
  );
}

/** Admin: chuyển video sang máy khác (vd máy đang làm bị hỏng). Máy mới phải có thư mục footage. */
export function AdminChuyenMay({ job, may }: { job: string; may: { id: string; ten: string }[] }) {
  const [loi, action, pending] = useActionState(chuyenMay, null);
  if (!may.length) return null;
  return (
    <form action={action} className="inline wrap"
      onSubmit={(e) => { if (!confirm('Chuyển sang máy khác? Video sẽ làm lại từ dàn ý trên máy mới (ý kiến duyệt cũ vẫn giữ).')) e.preventDefault(); }}>
      <input type="hidden" name="job" value={job} />
      <select name="may" style={{ width: 'auto' }}>{may.map((m) => <option key={m.id} value={m.id}>{m.ten}</option>)}</select>
      <button type="submit" className="ghost" disabled={pending}>Chuyển máy</button>
      <KetQua loi={loi} pending={pending} />
    </form>
  );
}

const CHAY_LAI = [
  { tt: 'dang-chuan-bi', ten: 'Làm lại từ dàn ý' },
  { tt: 'canh-tram-xong', ten: 'Làm lại thẻ đồ họa' },
  { tt: 'dang-dung', ten: 'Dựng lại (kế hoạch + dựng)' },
  { tt: 'gop-y', ten: 'Chạy lại bước sửa theo góp ý' },
  { tt: 'cho-xem-nhap', ten: 'Đưa về chờ xem nháp' },
  { tt: 'cho-duyet-dan-y', ten: 'Mở lại (đưa về chờ duyệt dàn ý)' },
];
// Video Đồ họa: cùng các bước nhưng ý nghĩa khác (không có dàn ý / thẻ / cảnh trám)
const CHAY_LAI_DO_HOA = [
  { tt: 'dang-chuan-bi', ten: 'Làm lại từ kế hoạch cảnh (tốn AI)' },
  { tt: 'canh-tram-xong', ten: 'Làm lại giọng + hình (tốn AI)' },
  { tt: 'dang-dung', ten: 'Dựng lại video (không tốn AI)' },
  { tt: 'gop-y', ten: 'Chạy lại bước sửa theo góp ý' },
  { tt: 'cho-xem-nhap', ten: 'Đưa về chờ xem nháp (phải có bản nháp trước đó)' },
  { tt: 'cho-duyet-dan-y', ten: 'Mở lại (đưa về chờ duyệt kế hoạch cảnh)' },
];

// Video Avatar: dàn ý = kế hoạch đoạn; "thẻ" = giọng + người nói HeyGen (đoạn đã có clip thì dùng lại) + thẻ
const CHAY_LAI_AVATAR = [
  { tt: 'dang-chuan-bi', ten: 'Lập lại kế hoạch đoạn (tốn AI, có thể làm lại HeyGen)' },
  { tt: 'canh-tram-xong', ten: 'Làm lại giọng + người nói + thẻ (clip đã có thì dùng lại)' },
  { tt: 'dang-dung', ten: 'Dựng lại (kế hoạch dựng + dựng)' },
  { tt: 'gop-y', ten: 'Chạy lại bước sửa theo góp ý' },
  { tt: 'cho-xem-nhap', ten: 'Đưa về chờ xem nháp (phải có bản nháp trước đó)' },
  { tt: 'cho-duyet-dan-y', ten: 'Mở lại (đưa về cổng 1 — kế hoạch đoạn)' },
];

export function AdminChayLai({ job, doHoa, avatar }: { job: string; doHoa?: boolean; avatar?: boolean }) {
  const [loi, action, pending] = useActionState(datTrangThai, null);
  return (
    <form action={action} className="inline wrap">
      <input type="hidden" name="job" value={job} />
      <select name="trang_thai" defaultValue="dang-dung" style={{ width: 'auto' }}>
        {(doHoa ? CHAY_LAI_DO_HOA : avatar ? CHAY_LAI_AVATAR : CHAY_LAI).map((c) => <option key={c.tt} value={c.tt}>{c.ten}</option>)}
      </select>
      <input name="ly_do" placeholder="lý do (không bắt buộc)" style={{ width: 220, marginTop: 0 }} />
      <button type="submit" className="ghost" disabled={pending}>Đặt lại</button>
      <KetQua loi={loi} pending={pending} />
    </form>
  );
}
