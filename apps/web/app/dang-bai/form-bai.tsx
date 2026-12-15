'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { OAnhBai, type AnhHien } from './anh-bai';
import { KENH_GIAO_DIEN } from './chung';
import { doiGioDang, luuBai, rutVeSua, taoBaiTay, timVideoDrive, vietCaptionAI } from './actions';

/** ISO → giá trị ô chọn ngày giờ theo giờ Việt Nam ("2026-12-08T19:30"). */
export function gioOChon(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000);
  return d.toISOString().slice(0, 16);
}

function KetQua({ loi, pending, cho = 'Đang gửi…' }: { loi: string | null; pending: boolean; cho?: string }) {
  if (pending) return <span className="meta">{cho}</span>;
  if (!loi) return null;
  return <span className={loi.startsWith('✓') || loi.startsWith('AI đang') ? 'on' : 'warn'}>{loi}</span>;
}

export interface BaiForm {
  id?: string;
  ten: string;
  nguon: string;
  /** video (như cũ) | anh: bài 1–10 ảnh, chỉ Facebook + Instagram */
  loai?: 'video' | 'anh';
  anh?: AnhHien[];
  /** ảnh dự phòng máy dựng đã chỉnh sẵn (bấm thêm vào bài) */
  anh_du?: AnhHien[];
  link_drive: string | null;
  san_pham: string | null;
  ghi_chu: string | null;
  caption: string;
  /** tiêu đề video Facebook tự nhập (trống = lấy câu đầu caption) */
  tieu_de: string | null;
  kenh: string[];
  gio_dang: string | null;
  trang_thai: string;
  dang_chay: boolean;
  /** có kênh đã đăng → không rút về / hủy được nữa */
  da_dang?: boolean;
  /** caption do AI viết → phải duyệt; tự viết → bấm "Lên lịch" là xong (chủ shop chốt 2026-12-11) */
  caption_ai?: boolean;
}

/** Giờ sớm nhất được chọn: bây giờ + 30 phút (tính ở trình duyệt sau khi tải trang). */
function useGioSomNhat(): string | undefined {
  const [min, setMin] = useState<string>();
  useEffect(() => {
    const capNhat = () => setMin(gioOChon(new Date(Date.now() + 30 * 60_000).toISOString()));
    capNhat();
    const t = setInterval(capNhat, 60_000);
    return () => clearInterval(t);
  }, []);
  return min;
}

const laThuMuc = (l: string) => /\/folders\/[\w-]{20,}/.test(l);

/** Ô link Drive: dán link file video HOẶC link thư mục (app tìm video trong thư mục, nhiều video thì cho chọn). */
function OLinkDrive({ macDinh, fileChot }: { macDinh: string; fileChot?: string | null }) {
  const [link, setLink] = useState(macDinh);
  const [goc, setGoc] = useState(macDinh);
  if (macDinh !== goc) { setGoc(macDinh); setLink(macDinh); } // lưu xong app đổi thư mục → link file
  const [ds, setDs] = useState<{ ten: string; link: string; sua: string }[] | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  const [dangTim, batDau] = useTransition();
  const tim = (l: string) => batDau(async () => {
    setLoi(null); setDs(null);
    const kq = await timVideoDrive(l);
    if (kq.loi) setLoi(kq.loi);
    else if (kq.videos.length === 1) setLink(kq.videos[0]!.link);
    else setDs(kq.videos);
  });
  return (
    <label>
      <strong>Link Google Drive của video (hoặc thư mục chứa video)</strong>
      <span className="meta">
        Chuột phải video / thư mục trên Drive → Chia sẻ → "Bất kỳ ai có đường liên kết" → Sao chép đường liên kết.
        Dán link thư mục thì app tự tìm video trong đó (chỉ lớp ngoài, không vào thư mục con).
        {fileChot && <> File chốt trên máy dựng: <code>{fileChot}</code></>}
      </span>
      <input name="link_drive" value={link} placeholder="https://drive.google.com/file/d/…/view  hoặc  https://drive.google.com/drive/folders/…"
        onChange={(e) => { setLink(e.target.value); setDs(null); setLoi(null); if (laThuMuc(e.target.value)) tim(e.target.value); }} />
      {laThuMuc(link) && (
        <span className="inline wrap">
          <button type="button" className="ghost" disabled={dangTim} onClick={() => tim(link)}>🔍 Tìm video trong thư mục</button>
          {dangTim && <span className="meta">Đang mở thư mục…</span>}
        </span>
      )}
      {loi && <span className="warn">{loi}</span>}
      {ds && (
        <span className="settings">
          <span className="meta">Thư mục có {ds.length} video — chọn video để đăng:</span>
          {ds.map((v) => (
            <button key={v.link} type="button" className="ghost" style={{ textAlign: 'left' }} onClick={() => { setLink(v.link); setDs(null); }}>
              🎬 {v.ten}{v.sua ? <span className="meta"> · sửa {v.sua}</span> : null}
            </button>
          ))}
        </span>
      )}
    </label>
  );
}

export function FormBai({ bai, fileChot }: { bai: BaiForm; fileChot?: string | null }) {
  const [loiLuu, actLuu, dangLuu] = useActionState(bai.id ? luuBai : taoBaiTay, null);
  const [loiAI, actAI, dangAI] = useActionState(vietCaptionAI, null);
  const [caption, setCaption] = useState(bai.caption);
  // AI viết xong (trang tự tải lại) → đưa caption mới vào ô
  const [goc, setGoc] = useState(bai.caption);
  if (bai.caption !== goc) { setGoc(bai.caption); setCaption(bai.caption); }
  const khoa = bai.trang_thai !== 'soan';
  const gioMin = useGioSomNhat();
  const ban = dangLuu || dangAI || bai.dang_chay;
  const laAnh = bai.loai === 'anh';
  const kenhCo = laAnh ? KENH_GIAO_DIEN.filter((k) => k.ma !== 'tiktok') : KENH_GIAO_DIEN;
  return (
    <form action={actLuu} className="settings wide card">
      {bai.id && <input type="hidden" name="id" value={bai.id} />}
      <input type="hidden" name="loai" value={laAnh ? 'anh' : 'video'} />
      <fieldset disabled={khoa} className="settings wide" style={{ border: 0, padding: 0, margin: 0 }}>
        <label>
          <strong>Tên bài đăng</strong>
          <input name="ten" defaultValue={bai.ten} required />
        </label>
        {laAnh ? <OAnhBai macDinh={bai.anh ?? []} duPhong={bai.anh_du ?? []} khoa={khoa} /> : <OLinkDrive macDinh={bai.link_drive ?? ''} fileChot={fileChot} />}
        {bai.nguon !== 'video' && (
          <>
            <label>
              <strong>Sản phẩm</strong>
              <span className="meta">Tên / mã sản phẩm trong {laAnh ? 'ảnh' : 'video'} (để AI viết caption đúng)</span>
              <input name="san_pham" defaultValue={bai.san_pham ?? ''} />
            </label>
            <label>
              <strong>Ý chính của {laAnh ? 'bài' : 'video'}</strong>
              <textarea name="ghi_chu" rows={2} defaultValue={bai.ghi_chu ?? ''} />
            </label>
          </>
        )}
        {!laAnh && <label>
          <strong>Tiêu đề video (Facebook)</strong>
          <span className="meta">Hiện ở mục Video của trang Facebook. Để trống thì app tự lấy câu đầu caption (có thể bị cắt nếu câu dài).</span>
          <input name="tieu_de" defaultValue={bai.tieu_de ?? ''} maxLength={255} placeholder="vd: 3 bước chọn giày bóng đá tốt nhất" />
        </label>}
        <label>
          <strong>Caption</strong>
          <span className="meta">Dùng chung cho các kênh đăng. Admin tự viết; cần thì bấm nút AI bên dưới (tốn phí{laAnh ? ', AI xem được ảnh' : ''}).</span>
          <textarea name="caption" rows={10} value={caption} onChange={(e) => setCaption(e.target.value)} />
          <span className="meta">{caption.length} ký tự</span>
        </label>
        {bai.id && (
          <div className="inline wrap">
            <input name="yeu_cau" placeholder='Yêu cầu cho AI (không bắt buộc), vd "ngắn hơn, nhấn giá 1.610K"' style={{ flex: 1, minWidth: 260, marginTop: 0 }} />
            <button type="submit" formAction={actAI} className="ghost" disabled={ban}>✍ Viết caption bằng AI (~$0,02)</button>
            <KetQua loi={loiAI} pending={dangAI} />
          </div>
        )}
        <div>
          <strong>Kênh đăng</strong>
          <div className="inline wrap">
            {kenhCo.map((k) => (
              <label key={k.ma} className="inline">
                <input type="checkbox" name="kenh" value={k.ma} defaultChecked={bai.kenh.includes(k.ma)} /> {k.ten}
              </label>
            ))}
          </div>
          <span className="meta">{laAnh
            ? 'Bài ảnh: Facebook đăng bài nhiều ảnh, Instagram đăng bài ảnh (nhiều ảnh thì vuốt ngang). Không đăng TikTok.'
            : 'Facebook: video dài hơn 4 phút tự đăng dạng bài video thường, còn lại đăng Reel. Instagram: Reel.'}</span>
        </div>
        <label>
          <strong>Giờ đăng (giờ Việt Nam)</strong>
          <span className="meta">Sau bây giờ ít nhất 30 phút.</span>
          <input type="datetime-local" name="gio_dang" defaultValue={gioOChon(bai.gio_dang)} min={gioMin} style={{ width: 'auto' }} />
        </label>
      </fieldset>
      {!khoa ? (
        <div className="actions">
          <button type="submit" name="hanh_dong" value="luu" className="ghost" disabled={ban}>{bai.id ? 'Lưu nháp' : 'Tạo bài (lưu nháp)'}</button>
          {bai.id && (bai.caption_ai
            ? <button type="submit" name="hanh_dong" value="duyet" disabled={ban}>✓ Duyệt caption AI &amp; lên lịch</button>
            : <button type="submit" name="hanh_dong" value="duyet" disabled={ban}>📅 Lên lịch đăng</button>)}
          {!bai.id && <button type="submit" name="hanh_dong" value="len-lich" disabled={ban}>📅 Tạo &amp; lên lịch</button>}
          {bai.id && bai.caption_ai && <span className="meta">Caption do AI viết — đọc lại trước khi duyệt.</span>}
          <KetQua loi={loiLuu} pending={dangLuu} />
        </div>
      ) : (
        <>
          <KetQua loi={loiLuu} pending={false} />
          {bai.da_dang
            ? <p className="meta">✅ Bài đã đăng — không rút về sửa / hủy được nữa. Link từng nền tảng ở bảng &quot;Từng kênh&quot; phía trên.</p>
            : <><DoiGio id={bai.id!} gio={bai.gio_dang} gioMin={gioMin} /><RutVe id={bai.id!} /></>}
        </>
      )}
    </form>
  );
}

/** Bài đã duyệt: đổi giờ đăng ngay (app sửa giờ trên Buffer), không cần rút về. */
function DoiGio({ id, gio, gioMin }: { id: string; gio: string | null; gioMin?: string }) {
  const [loi, act, dang] = useActionState(doiGioDang, null);
  return (
    <div className="actions">
      <span className="meta">Đổi giờ đăng:</span>
      <input type="datetime-local" name="gio_moi" defaultValue={gioOChon(gio)} min={gioMin} style={{ width: 'auto', marginTop: 0 }} />
      <button type="submit" formAction={act} className="ghost" disabled={dang}>🕒 Đổi giờ</button>
      <KetQua loi={loi} pending={dang} />
    </div>
  );
}

function RutVe({ id }: { id: string }) {
  const [loi, act, dang] = useActionState(rutVeSua, null);
  return (
    <div className="actions">
      <span className="meta">Bài đã duyệt. Muốn sửa caption / giờ / kênh:</span>
      <button type="submit" formAction={act} className="ghost" disabled={dang}
        onClick={(e) => { if (!confirm('Rút bài về sửa? Bài nháp / bài đã lên lịch trên Buffer (kênh chưa đăng) sẽ bị gỡ.')) e.preventDefault(); }}>
        ↩ Rút về sửa
      </button>
      <KetQua loi={loi} pending={dang} />
    </div>
  );
}
