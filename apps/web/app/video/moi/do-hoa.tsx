'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { NGUON_LOI, tenAnToan, type Footage, type NguonLoi } from '@/lib/video';
import { batDau, taoVideoDoHoa } from '../actions';
import type { TuDuAn } from './form';

const TOI_DA_MB = 50; // giới hạn 1 file của Supabase gói miễn phí

/** Tạo video phong cách Đồ họa: lời đọc từ dự án / kịch bản dán vào / ý tưởng / file chuẩn bị sẵn.
 *  Ảnh giày thật + file ghi âm: để sẵn trong thư mục Footage\<tên> trên máy dựng, hoặc tải lên ở đây. */
export function TaoDoHoaForm({ phongCach, footage, tuDuAn }: { phongCach: string; footage: Footage[]; tuDuAn?: TuDuAn | null }) {
  const router = useRouter();
  const [loaiLoi, setLoaiLoi] = useState<NguonLoi>(tuDuAn ? 'du-an' : 'y-tuong');
  const [files, setFiles] = useState<File[]>([]);
  const [dang, setDang] = useState('');
  const [loi, setLoi] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const nguon = (Object.keys(NGUON_LOI) as NguonLoi[]).filter((k) => k !== 'du-an' || tuDuAn);
  const nang = files.filter((f) => f.size > TOI_DA_MB * 1024 * 1024);

  async function gui(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (dang) return;
    setLoi('');
    if (nang.length) {
      setLoi(`File quá ${TOI_DA_MB}MB: ${nang.map((f) => f.name).join(', ')}. Chép bằng USB vào thư mục chuẩn bị sẵn trên máy dựng.`);
      return;
    }
    const fd = new FormData(e.currentTarget);
    fd.set('so_file', String(files.length));
    setDang('Đang tạo video…');
    const kq = await taoVideoDoHoa(fd);
    if (kq.loi || !kq.id) {
      setLoi(kq.loi ?? 'Không tạo được video.');
      setDang('');
      return;
    }
    if (files.length) {
      const sb = supabaseBrowser();
      const ghi: string[] = [];
      let hong = 0;
      for (const [i, f] of files.entries()) {
        setDang(`Đang tải file ${i + 1}/${files.length}: ${f.name}`);
        const { error } = await sb.storage.from('video-xem').upload(`${kq.id}/canh-tram/${tenAnToan(f.name)}`, f, { upsert: true });
        ghi.push(error ? `✗ ${f.name}: ${error.message}` : `✓ ${f.name}`);
        if (error) hong++;
        setLog([...ghi]);
      }
      if (hong) {
        // việc vẫn nằm ở "chờ tải file lên": sang trang video tải lại file hỏng rồi bấm Bắt đầu
        router.push(`/video/${kq.id}`);
        return;
      }
      setDang('Tải xong, đang giao cho máy…');
      const l = await batDau(kq.id);
      if (l) {
        setLoi(l);
        router.push(`/video/${kq.id}`);
        return;
      }
    }
    router.push(`/video/${kq.id}`);
  }

  return (
    <form onSubmit={gui} className="settings wide">
      <input type="hidden" name="phong_cach" value={phongCach} />
      {tuDuAn && <input type="hidden" name="du_an_id" value={tuDuAn.id} />}
      <label>
        <strong>Tên video</strong>
        <input name="ten" required placeholder="vd Giày TF là gì" defaultValue={tuDuAn?.tieu_de ?? ''} />
      </label>

      <fieldset className="settings wide">
        <legend><strong>Lời đọc lấy từ đâu</strong></legend>
        {nguon.map((k) => (
          <label key={k} className="inline">
            <input type="radio" name="loai_loi" value={k} checked={loaiLoi === k} onChange={() => setLoaiLoi(k)} style={{ width: 'auto' }} />
            <span>{NGUON_LOI[k]}{k === 'du-an' && tuDuAn ? ` (${tuDuAn.ten}, ${tuDuAn.so_doan} đoạn)` : ''}</span>
          </label>
        ))}
        {loaiLoi !== 'du-an' && (
          <label>
            <span className="meta">
              {loaiLoi === 'kich-ban' && 'Dán nguyên kịch bản. AI giữ ý và thứ tự, chỉ sửa cho dễ đọc thành tiếng.'}
              {loaiLoi === 'y-tuong' && 'Gõ ý tưởng + các ý chính muốn nói (thông tin giá, thông số phải có ở đây — AI không tự bịa). AI viết lời 45–60 giây, dài hơn nếu cần.'}
              {loaiLoi === 'file' && 'Máy đọc file ghi âm (ưu tiên) hoặc kich-ban.txt trong thư mục / file tải lên. Ô này để ghi chú thêm (không bắt buộc).'}
            </span>
            <textarea name="noi_dung" rows={loaiLoi === 'file' ? 2 : 8} required={loaiLoi === 'kich-ban' || loaiLoi === 'y-tuong'} />
          </label>
        )}
        <span className="meta">Có file ghi âm (trong thư mục hoặc tải lên) thì video dùng giọng trong file đó, lời = đúng những gì nói trong file. Không có thì dùng giọng AI.</span>
      </fieldset>

      <label>
        <strong>Thư mục chuẩn bị sẵn trên máy dựng (không bắt buộc)</strong>
        <select name="footage" defaultValue="">
          <option value="">— không dùng thư mục —</option>
          {footage.map((f) => (
            <option key={f.ten} value={f.ten}>
              {f.ten} — {f.o_dau.map((o) => `${o.may}${o.bat ? '' : ' (đang tắt)'}`).join(', ')}
            </option>
          ))}
        </select>
        <span className="meta">
          Chép sẵn vào <code>Footage\YYYY-MM-DD_ten</code> trên máy dựng: ảnh giày thật (jpg/png — đặt <strong>tên file = tên sản phẩm</strong>,
          vd <code>adidas-f50-tf.jpg</code>), file ghi âm (mp3/m4a/wav), <code>kich-ban.txt</code>. Chọn thư mục thì video do máy chứa nó dựng;
          không chọn thì máy nào có phong cách này cũng nhận.
        </span>
      </label>

      <label>
        <strong>Tải file lên (khi không vào được máy dựng)</strong>
        <span className="meta">Ảnh giày thật, file ghi âm, kich-ban.txt. Mỗi file ≤ {TOI_DA_MB}MB. Trùng với thư mục thì file tải lên được ưu tiên.</span>
        <input type="file" multiple accept="image/*,audio/*,.txt,.m4a,.mp3,.wav" disabled={!!dang}
          onChange={(e) => setFiles(Array.from(e.currentTarget.files ?? []))} />
        {!!files.length && <span className="meta">{files.length} file: {files.map((f) => `${f.name} (${(f.size / 1048576).toFixed(1)}MB)`).join(', ')}</span>}
        {!!nang.length && <span className="warn">Quá {TOI_DA_MB}MB: {nang.map((f) => f.name).join(', ')}</span>}
      </label>

      <p className="meta">3 bước duyệt: kế hoạch cảnh → hình mới (tự bỏ qua nếu không vẽ hình mới) → bản nháp. Chi phí AI khoảng $1/video.</p>
      <div className="inline">
        <button type="submit" disabled={!!dang}>{dang ? 'Đang làm…' : 'Tạo video'}</button>
        {dang && <span className="meta">{dang}</span>}
        {loi && <span className="warn">{loi}</span>}
      </div>
      {!!log.length && <pre className="run-log">{log.join('\n')}</pre>}
    </form>
  );
}
