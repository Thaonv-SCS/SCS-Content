import Link from 'next/link';
import { requireQuyen } from '@/lib/auth';
import { FormBai } from '../form-bai';

export default async function BaiMoi() {
  await requireQuyen('dang-bai');
  return (
    <>
      <p><Link href="/dang-bai">← Đăng bài</Link></p>
      <h1>Bài đăng mới — video dựng tay</h1>
      <p className="meta">Video làm ở Video editor thì không cần vào đây: mở video đã chốt → bấm "📣 Tạo bài đăng" (app điền sẵn tên, AI đọc được kịch bản).</p>
      <FormBai bai={{ ten: '', nguon: 'tay', link_drive: null, san_pham: null, ghi_chu: null, caption: '', tieu_de: null, kenh: ['facebook', 'tiktok', 'instagram'], gio_dang: null, trang_thai: 'soan', dang_chay: false }} />
    </>
  );
}
