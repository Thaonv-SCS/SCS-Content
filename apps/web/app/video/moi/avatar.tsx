'use client';

import { useActionState, useState } from 'react';
import { KIEU_CHU_AVATAR, NGUON_LOI_AVATAR, type Footage, type KieuChuAvatar, type NguonLoiAvatar } from '@/lib/video';
import { taoVideoAvatar } from '../actions';
import type { TuDuAn } from './form';

/** Tạo video phong cách Avatar: người nói = avatar HeyGen của chủ shop, cảnh trám lấy trong Footage\<thư mục>\Canh tram. */
export function TaoAvatarForm({ phongCach, footage, daDung, tuDuAn }: {
  phongCach: string; footage: Footage[]; daDung: string[]; tuDuAn?: TuDuAn | null;
}) {
  const [loi, action, pending] = useActionState(taoVideoAvatar, null);
  const [loaiLoi, setLoaiLoi] = useState<NguonLoiAvatar>(tuDuAn ? 'du-an' : 'kich-ban');
  const nguon = (Object.keys(NGUON_LOI_AVATAR) as NguonLoiAvatar[]).filter((k) => k !== 'du-an' || tuDuAn);
  const goiYTen = (f: string) => f.replace(/^\d{4}-\d{2}-\d{2}[_ -]+/, '').replace(/[-_]/g, ' ');

  return (
    <form action={action} className="settings wide">
      <input type="hidden" name="phong_cach" value={phongCach} />
      {tuDuAn && <input type="hidden" name="du_an_id" value={tuDuAn.id} />}
      <label>
        <strong>Thư mục footage chứa cảnh trám</strong>
        <select name="footage" required defaultValue="" onChange={(e) => {
          const ten = e.currentTarget.form?.elements.namedItem('ten') as HTMLInputElement | null;
          if (ten && !ten.value) ten.value = goiYTen(e.currentTarget.value);
        }}>
          <option value="" disabled>— chọn —</option>
          {footage.map((f) => (
            <option key={f.ten} value={f.ten}>
              {f.ten} — {f.o_dau.map((o) => `${o.may}${o.bat ? '' : ' (đang tắt)'}`).join(', ')}{daDung.includes(f.ten) ? ' · đã từng tạo video' : ''}
            </option>
          ))}
        </select>
        <span className="meta">
          Ảnh + video cảnh trám để trong thư mục con <code>Canh tram</code> của thư mục này (chia thư mục con thoải mái). Video do máy chứa
          thư mục này dựng.
        </span>
      </label>
      <label>
        <strong>Tên video</strong>
        <input name="ten" required placeholder="vd Sự trở lại của Mizuno Monarcida" defaultValue={tuDuAn?.tieu_de ?? ''} />
      </label>
      <label>
        <strong>Sản phẩm trong video</strong>
        <span className="meta">Tên đôi giày (hãng + dòng + màu). Máy dùng để <strong>loại các look đang cầm giày khác</strong> — look cầm đúng đôi này thì vẫn dùng.</span>
        <input name="san_pham" placeholder="vd Mizuno Monarcida Neo IV Select AS TF màu hồng đỏ" />
      </label>

      <fieldset className="settings wide">
        <legend><strong>Lời lấy từ đâu</strong></legend>
        {nguon.map((k) => (
          <label key={k} className="inline">
            <input type="radio" name="loai_loi" value={k} checked={loaiLoi === k} onChange={() => setLoaiLoi(k)} style={{ width: 'auto' }} />
            <span>{NGUON_LOI_AVATAR[k]}{k === 'du-an' && tuDuAn ? ` (${tuDuAn.ten}, ${tuDuAn.so_doan} đoạn)` : ''}</span>
          </label>
        ))}
        {loaiLoi !== 'du-an' && (
          <label>
            <span className="meta">
              {loaiLoi === 'kich-ban'
                ? 'Dán nguyên lời nói. Máy giữ nguyên chữ, chỉ chia đoạn người nói / cảnh trám. Viết số kiểu "1600k" cũng được — máy tự đọc thành "1 triệu 6".'
                : 'Gõ ý tưởng + các ý chính (giá, thông số phải có ở đây — AI không tự bịa). AI viết lời 60–100 giây, mày xem và sửa ở cổng 1.'}
            </span>
            <textarea name="noi_dung" rows={8} required />
          </label>
        )}
      </fieldset>

      <fieldset className="settings wide">
        <legend><strong>Kiểu chữ</strong></legend>
        {(Object.keys(KIEU_CHU_AVATAR) as KieuChuAvatar[]).map((k) => (
          <label key={k} className="inline">
            <input type="radio" name="kieu_chu" value={k} defaultChecked={k === 'hop'} style={{ width: 'auto' }} />
            <span>{KIEU_CHU_AVATAR[k]}</span>
          </label>
        ))}
      </fieldset>

      <label>
        <strong>Hook gợi ý</strong>
        <span className="meta">Chữ lớn mở đầu (bỏ trống thì máy tự đề xuất)</span>
        <input name="hook" placeholder="vd Giày quốc dân trở lại — 1 củ 6 còn đáng?" defaultValue={tuDuAn?.hook ?? ''} />
      </label>

      <p className="meta">
        Các bước duyệt: <strong>kế hoạch đoạn</strong> (đổi look, sửa lời, xem ước tính tiền HeyGen — chỉ admin duyệt vì từ đây bắt đầu tốn
        tiền) → thẻ đồ họa → bản nháp. Chi phí khoảng $3–4 / video 100 giây (HeyGen ~$2,15 / phút người nói + AI ~$1,5).
      </p>
      <div className="inline">
        <button type="submit" disabled={pending}>{pending ? 'Đang tạo…' : 'Tạo video'}</button>
        {loi && <span className="warn">{loi}</span>}
      </div>
    </form>
  );
}
