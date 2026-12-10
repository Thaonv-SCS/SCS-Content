'use client';

import { useActionState, useState } from 'react';
import { BUOC, MO_HINH, UOC_TINH, usd } from '@/lib/video';
import { taoViec } from '../actions';
import type { Footage, PhongCach } from '@/lib/video';
import { TaoDoHoaForm } from './do-hoa';
import { TaoAvatarForm } from './avatar';

/** Tạo video từ Dự án video: điền sẵn, máy dựng đọc kịch bản + shotlist. */
export type TuDuAn = { id: string; ten: string; tieu_de: string; hook: string; phong_cach: string | null; so_doan: number; so_canh: number };

export function TaoViecForm({ footage, phongCach, daDung, tuDuAn }: {
  footage: Footage[]; phongCach: PhongCach[]; daDung: string[]; tuDuAn?: TuDuAn | null;
}) {
  const [pc, setPc] = useState((tuDuAn?.phong_cach && phongCach.some((p) => p.ten === tuDuAn.phong_cach) ? tuDuAn.phong_cach : null)
    ?? phongCach.find((p) => !p.loai || p.loai === 'footage')?.ten ?? phongCach[0]?.ten ?? 'co-ban');
  const loai = phongCach.find((p) => p.ten === pc)?.loai;
  const doHoa = loai === 'do-hoa';
  const chonPc = (
    <label>
      <strong>Phong cách</strong>
      <select value={pc} onChange={(e) => setPc(e.target.value)}>
        {phongCach.map((p) => (
          <option key={p.ten} value={p.ten}>
            {p.ten}{p.loai === 'do-hoa' ? ' — toàn hình minh họa, không cần footage' : ''}{p.loai === 'avatar' ? ' — người nói avatar HeyGen + cảnh trám' : ''}{p.rieng ? ' (thử nghiệm, chỉ có trên máy này)' : ''}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="card settings wide">
      {chonPc}
      {doHoa
        ? <TaoDoHoaForm key={pc} phongCach={pc} footage={footage} tuDuAn={tuDuAn} />
        : loai === 'avatar'
          ? <TaoAvatarForm key={pc} phongCach={pc} footage={footage} daDung={daDung} tuDuAn={tuDuAn} />
          : <FootageForm footage={footage} phongCach={pc} daDung={daDung} tuDuAn={tuDuAn} />}
    </div>
  );
}

function FootageForm({ footage, phongCach, daDung, tuDuAn }: {
  footage: Footage[]; phongCach: string; daDung: string[]; tuDuAn?: TuDuAn | null;
}) {
  const [loi, action, pending] = useActionState(taoViec, null);
  const [chon, setChon] = useState<Record<string, string>>(Object.fromEntries(BUOC.map((b) => [b.ma, b.macDinh])));
  const uoc = (buoc: string) => UOC_TINH[buoc]?.[chon[buoc] ?? ''] ?? null;
  // "sửa" chỉ chạy khi có góp ý; không tính vào ước tính cơ bản
  const tong = BUOC.filter((b) => b.ma !== 'sua').reduce((t, b) => t + (uoc(b.ma) ?? 0), 0);
  const chuaThu = BUOC.some((b) => uoc(b.ma) == null);
  const goiYTen = (f: string) => f.replace(/^\d{4}-\d{2}-\d{2}_/, '').replace(/-/g, ' ');

  return (
    <form action={action} className="settings wide">
      {tuDuAn && <input type="hidden" name="du_an_id" value={tuDuAn.id} />}
      <input type="hidden" name="phong_cach" value={phongCach} />
      <label>
        <strong>Thư mục footage trên máy dựng</strong>
        <select name="footage" required defaultValue="" onChange={(e) => {
          const ten = (e.currentTarget.form?.elements.namedItem('ten') as HTMLInputElement | null);
          if (ten && !ten.value) ten.value = goiYTen(e.currentTarget.value);
        }}>
          <option value="" disabled>— chọn —</option>
          {footage.map((f) => (
            <option key={f.ten} value={f.ten}>
              {f.ten} — {f.o_dau.map((o) => `${o.may}${o.bat ? '' : ' (đang tắt)'}`).join(', ')}{daDung.includes(f.ten) ? ' · đã từng tạo video' : ''}
            </option>
          ))}
        </select>
        <span className="meta">Sau tên footage là máy đang chứa nó — video sẽ do máy đó dựng.</span>
        {!footage.length && <span className="warn">Chưa máy dựng nào báo thư mục footage (máy tắt hoặc chưa chép footage).</span>}
      </label>
      <label>
        <strong>Tên video</strong>
        <input name="ten" required placeholder="vd Tất chống trơn Kelme 160K" defaultValue={tuDuAn?.tieu_de ?? ''} />
      </label>
      <label>
        <strong>Hook gợi ý</strong>
        <span className="meta">Câu mở đầu hiện chữ to 3 giây đầu (bỏ trống thì bộ não tự đề xuất)</span>
        <input name="hook" placeholder="vd 160K cho 1 đôi tất chống trơn có gì?" defaultValue={tuDuAn?.hook ?? ''} />
      </label>

      <details>
        <summary><strong>Mô hình AI từng bước</strong> <span className="meta">— ước tính {usd(tong)}/video{chuaThu ? ' (có bước chưa thử, chưa tính)' : ''}</span></summary>
        <div className="scroll">
          <table>
            <thead><tr><th>Bước</th><th>Mô hình</th><th>Mức suy nghĩ</th><th>Ước tính</th></tr></thead>
            <tbody>
              {BUOC.map((b) => (
                <tr key={b.ma}>
                  <td>{b.ten}{b.ma === 'sua' && <div className="meta">chỉ chạy khi có góp ý</div>}</td>
                  <td>
                    <select name={`model_${b.ma}`} value={chon[b.ma]} onChange={(e) => setChon({ ...chon, [b.ma]: e.target.value })}>
                      {MO_HINH.map((m) => <option key={m.ma} value={m.ma}>{m.ten}{m.ma === b.macDinh ? ' — mặc định' : ''}</option>)}
                    </select>
                  </td>
                  <td>
                    <select name={`effort_${b.ma}`} defaultValue="medium">
                      <option value="low">thấp</option>
                      <option value="medium">vừa</option>
                      <option value="high">cao</option>
                    </select>
                  </td>
                  <td>{uoc(b.ma) == null ? <span className="warn">chưa thử</span> : usd(uoc(b.ma))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="meta">Ước tính đo trên video 2,5 phút ở mức suy nghĩ "vừa". Suy nghĩ "cao" đắt hơn khoảng 1,5–2 lần.</p>
      </details>

      <div className="inline">
        <button type="submit" disabled={pending}>{pending ? 'Đang tạo…' : 'Tạo video'}</button>
        {loi && <span className="warn">{loi}</span>}
      </div>
    </form>
  );
}
