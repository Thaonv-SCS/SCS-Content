import Link from 'next/link';
import { requireQuyen } from '@/lib/auth';
import { FormBai } from '../form-bai';
import { NhieuVideo } from '../nhieu-video';

export default async function BaiMoi({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  await requireQuyen('dang-bai');
  const laAnh = (await searchParams).loai === 'anh';
  return (
    <>
      <p><Link href="/dang-bai">← Đăng bài</Link></p>
      <h1>{laAnh ? 'Bài đăng mới — ảnh' : 'Bài đăng mới — video dựng tay'}</h1>
      <p className="meta">
        {laAnh
          ? <>Chọn 1–10 ảnh đã chỉnh sẵn (máy tính hoặc điện thoại), viết caption, chọn giờ. Đăng Facebook + Instagram. Muốn đăng video thì <Link href="/dang-bai/moi">tạo bài video</Link>.</>
          : <>Video làm ở Video editor thì không cần vào đây: mở video đã chốt → bấm &quot;📣 Tạo bài đăng&quot; (app điền sẵn tên, AI đọc được kịch bản). Muốn đăng ảnh thì <Link href="/dang-bai/moi?loai=anh">tạo bài ảnh</Link>.</>}
      </p>
      {!laAnh && <NhieuVideo />}
      {!laAnh && <h2>Hoặc tạo 1 bài, điền luôn</h2>}
      <FormBai bai={{
        ten: '', nguon: 'tay', loai: laAnh ? 'anh' : 'video', anh: [], link_drive: null, san_pham: null, ghi_chu: null, caption: '', tieu_de: null,
        kenh: laAnh ? ['facebook', 'instagram'] : ['facebook', 'tiktok', 'instagram'], gio_dang: null, trang_thai: 'soan', dang_chay: false,
      }} />
    </>
  );
}
