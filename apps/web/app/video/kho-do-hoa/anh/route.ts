import { currentUser } from '@/lib/auth';
import { docFile, LoiKho } from '@/lib/kho-do-hoa';

/** Ảnh trong kho Đồ họa (repo riêng tư trên GitHub) → trình duyệt. Chỉ người có quyền Video xem được. */
export async function GET(req: Request) {
  const me = await currentUser();
  if (!me || me.videoQuyen.length === 0) return new Response('Không có quyền', { status: 403 });
  const p = new URL(req.url).searchParams.get('p') ?? '';
  try {
    const r = await docFile(p);
    if (!r.ok) return new Response('Không thấy ảnh', { status: r.status === 404 ? 404 : 502 });
    return new Response(r.body, {
      headers: {
        'Content-Type': p.endsWith('.png') ? 'image/png' : p.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg',
        // ảnh đổi thì tên kèm ?v=<mã phiên bản> đổi theo → giữ lâu trong trình duyệt được
        'Cache-Control': 'private, max-age=86400',
      },
    });
  } catch (e) {
    return new Response(e instanceof LoiKho ? e.message : 'Lỗi', { status: 400 });
  }
}
