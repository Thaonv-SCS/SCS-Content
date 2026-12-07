'use client';

import { useFormStatus } from 'react-dom';
import { daDangTay, taoTuVideo, thuLaiKenh, xoaBaiDang } from './actions';

function Nut({ children, className, hoi }: { children: React.ReactNode; className?: string; hoi?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}
      onClick={hoi ? (e) => { if (!confirm(hoi)) e.preventDefault(); } : undefined}>
      {pending ? 'Đang gửi…' : children}
    </button>
  );
}

/** Đánh dấu kênh đã đăng tay (dán link bài nếu có). */
export function DangTayForm({ kenhId }: { kenhId: string }) {
  return (
    <form action={daDangTay} className="inline">
      <input type="hidden" name="kenh_id" value={kenhId} />
      <input name="link" placeholder="Link bài đã đăng (không bắt buộc)" style={{ marginTop: 0, minWidth: 200 }} />
      <Nut className="ghost">✓ Đã đăng tay</Nut>
    </form>
  );
}

export function ThuLaiForm({ kenhId }: { kenhId: string }) {
  return (
    <form action={thuLaiKenh} className="inline">
      <input type="hidden" name="kenh_id" value={kenhId} />
      <Nut className="ghost">↻ Thử lại</Nut>
    </form>
  );
}

/** Hủy bài (đang soạn / nháp / đã duyệt chưa đăng): gỡ bài nháp + bài lên lịch trên Buffer, kênh đã đăng thì giữ nguyên. */
export function XoaBaiForm({ id, gon }: { id: string; gon?: boolean }) {
  return (
    <form action={xoaBaiDang} className="inline">
      <input type="hidden" name="id" value={id} />
      <Nut className={gon ? 'ghost' : 'danger'}
        hoi="Hủy bài đăng này? Bài nháp / bài đã lên lịch trên Buffer (kênh chưa đăng) cũng bị gỡ. Kênh đã đăng thì giữ nguyên.">
        {gon ? '✕ Hủy' : '✕ Hủy bài'}
      </Nut>
    </form>
  );
}

/** Nút ở trang video đã chốt. */
export function TaoTuVideoForm({ video }: { video: string }) {
  return (
    <form action={taoTuVideo} className="inline">
      <input type="hidden" name="video" value={video} />
      <Nut>📣 Tạo bài đăng</Nut>
    </form>
  );
}
